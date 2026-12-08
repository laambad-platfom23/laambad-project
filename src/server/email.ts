/**
 * Transactional e-mail through the Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email).
 * No SDK: one fetch call. Sender domain laambad.online is verified in Resend.
 *
 * Env (server only, from .env / process env — never sent to the browser):
 *   RESEND_API_KEY   required to send
 *   EMAIL_FROM       optional, default "Laambad <no-reply@laambad.online>"
 *   EMAIL_REPLY_TO   optional
 *
 * Without RESEND_API_KEY in development the message is printed to the server terminal instead,
 * so the flows can be tested locally. In production nothing is printed.
 */
import { prisma, newId } from "@/lib/db";

const RESEND_URL = "https://api.resend.com/emails";

/**
 * A21: every e-mail is written to sent_emails (Notification center). Codes in subjects ("123456 is your …
 * code") are masked, so the log never holds a sign-in or reset code. Never throws.
 */
async function logSent(mails: Mail[], ok: boolean) {
  if (!mails.length) return;
  try {
    await prisma.sentEmail.createMany({
      data: mails.map((m) => ({
        id: newId(),
        toEmail: m.to.slice(0, 255),
        subject: m.subject.replace(/\b\d{4,8}\b/g, "••••••").slice(0, 300),
        ok,
      })),
    });
  } catch (e) {
    console.error("[email] log failed:", (e as { code?: string })?.code ?? (e as Error)?.message);
  }
}
const DEFAULT_FROM = "Laambad <no-reply@laambad.online>";

export type Mail = { to: string; subject: string; html: string; text: string };

export function isEmailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY?.trim();
}

export async function sendEmail(mail: Mail): Promise<{ ok: boolean }> {
  const r = await sendEmailRaw(mail);
  await logSent([mail], r.ok);
  return r;
}

async function sendEmailRaw(mail: Mail): Promise<{ ok: boolean }> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`\n[email:dev] RESEND_API_KEY not set — message NOT sent.\n  to: ${mail.to}\n  subject: ${mail.subject}\n${mail.text}\n`);
      return { ok: true };
    }
    console.error("[email] RESEND_API_KEY not set; cannot send");
    return { ok: false };
  }
  const body: Record<string, unknown> = {
    from: process.env.EMAIL_FROM?.trim() || DEFAULT_FROM,
    to: [mail.to],
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
  };
  const replyTo = process.env.EMAIL_REPLY_TO?.trim();
  if (replyTo) body.reply_to = replyTo;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15_000);
  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      // Resend's error body never contains the key; keep it short and do not log the recipient
      const msg = (await res.text().catch(() => "")).slice(0, 200);
      console.error(`[email] resend http ${res.status}: ${msg}`);
      return { ok: false };
    }
    return { ok: true };
  } catch (e) {
    console.error(`[email] resend request failed: ${(e as { name?: string })?.name ?? "error"}`);
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Several e-mails in ONE Resend request (POST /emails/batch, at most 100): Resend counts requests against its
 * rate limit, so a class notice to many students does not get throttled (and never blocks the sign-in codes).
 */
export async function sendEmailBatch(mails: Mail[]): Promise<{ ok: boolean }> {
  if (!mails.length) return { ok: true };
  const r = await sendEmailBatchRaw(mails);
  await logSent(mails.slice(0, 100), r.ok);
  return r;
}

async function sendEmailBatchRaw(mails: Mail[]): Promise<{ ok: boolean }> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`\n[email:dev] RESEND_API_KEY not set — ${mails.length} messages NOT sent (first: ${mails[0].subject}).\n`);
      return { ok: true };
    }
    console.error("[email] RESEND_API_KEY not set; cannot send");
    return { ok: false };
  }
  const from = process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;
  const replyTo = process.env.EMAIL_REPLY_TO?.trim();
  const body = mails.slice(0, 100).map((m) => ({
    from,
    to: [m.to],
    subject: m.subject,
    html: m.html,
    text: m.text,
    ...(replyTo ? { reply_to: replyTo } : {}),
  }));
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20_000);
  try {
    const res = await fetch(`${RESEND_URL}/batch`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      const msg = (await res.text().catch(() => "")).slice(0, 200);
      console.error(`[email] resend batch http ${res.status}: ${msg}`);
      return { ok: false };
    }
    return { ok: true };
  } catch (e) {
    console.error(`[email] resend batch failed: ${(e as { name?: string })?.name ?? "error"}`);
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

// ── templates ──
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const CODE_FOOTER = "If you did not request this, you can ignore this e-mail. Nobody at Laambad will ever ask you for this code.";

/** A68: the official logo (white + orange PNG, made from the brand-pack SVG) on the navy header of every e-mail */
function logoUrl() {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
  return `${base.startsWith("https://") ? base : "https://laambad.online"}/images/email/laambad-logo-white.png`;
}

function layout(title: string, inner: string, footerHtml: string = esc(CODE_FOOTER)) {
  return `<!doctype html><html><body style="margin:0;background:#EEF1F5;font-family:Arial,Helvetica,sans-serif;color:#0B1F3A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#0B1F3A;padding:18px 28px;color:#ffffff;font-size:20px;font-weight:bold">
<a href="https://laambad.online" style="text-decoration:none;color:#ffffff"><img src="${logoUrl()}" width="158" height="60" alt="Laambad — E-Learning Platform" style="display:block;border:0;outline:none;width:158px;height:60px"></a></td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 12px;font-size:20px">${esc(title)}</h1>
${inner}
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b">
${footerHtml}</td></tr>
</table></td></tr></table></body></html>`;
}

function codeBlock(code: string) {
  return `<div style="margin:20px 0;text-align:center"><span style="display:inline-block;letter-spacing:8px;font-size:32px;font-weight:bold;background:#f1f5f9;border-radius:12px;padding:14px 22px;font-family:'Courier New',monospace">${esc(code)}</span></div>`;
}

export function resetPasswordMail(input: { to: string; name: string; code: string; link: string; minutes: number }): Mail {
  const hi = input.name ? `Hi ${esc(input.name)},` : "Hi,";
  return {
    to: input.to,
    subject: `${input.code} is your Laambad password reset code`,
    html: layout(
      "Reset your password",
      `<p style="margin:0 0 8px;line-height:1.5">${hi}</p>
<p style="margin:0;line-height:1.5">Use this code to set a new password for your Laambad account:</p>
${codeBlock(input.code)}
<p style="text-align:center;margin:0 0 20px"><a href="${esc(input.link)}" style="display:inline-block;background:#FF8F00;color:#0B1F3A;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px">Reset password</a></p>
<p style="margin:0;font-size:13px;color:#64748b;line-height:1.5">The code and the button work once and expire in ${input.minutes} minutes.</p>`
    ),
    text: `${input.name ? `Hi ${input.name},` : "Hi,"}\n\nYour Laambad password reset code: ${input.code}\nOr open: ${input.link}\n\nIt works once and expires in ${input.minutes} minutes. If you did not request this, ignore this e-mail.`,
  };
}

export function verifyEmailMail(input: { to: string; name: string; code: string; minutes: number }): Mail {
  const hi = input.name ? `Hi ${esc(input.name)},` : "Hi,";
  return {
    to: input.to,
    subject: `${input.code} is your Laambad verification code`,
    html: layout(
      "Verify your e-mail",
      `<p style="margin:0 0 8px;line-height:1.5">${hi}</p>
<p style="margin:0;line-height:1.5">Enter this code on Laambad to confirm your e-mail address:</p>
${codeBlock(input.code)}
<p style="margin:0;font-size:13px;color:#64748b;line-height:1.5">The code expires in ${input.minutes} minutes.</p>`
    ),
    text: `${input.name ? `Hi ${input.name},` : "Hi,"}\n\nYour Laambad verification code: ${input.code}\n\nIt expires in ${input.minutes} minutes. If you did not request this, ignore this e-mail.`,
  };
}

/** A46: the 6-digit code to sign in without a password */
export function loginCodeMail(input: { to: string; name: string; code: string; minutes: number }): Mail {
  const hi = input.name ? `Hi ${esc(input.name)},` : "Hi,";
  return {
    to: input.to,
    subject: `${input.code} is your Laambad sign-in code`,
    html: layout(
      "Sign in to Laambad",
      `<p style="margin:0 0 8px;line-height:1.5">${hi}</p>
<p style="margin:0;line-height:1.5">Enter this code on Laambad to sign in (no password needed):</p>
${codeBlock(input.code)}
<p style="margin:0;font-size:13px;color:#64748b;line-height:1.5">The code expires in ${input.minutes} minutes and works once. If you did not ask for it, ignore this e-mail — nobody can sign in without the code.</p>`
    ),
    text: `${input.name ? `Hi ${input.name},` : "Hi,"}${"\n\n"}Your Laambad sign-in code: ${input.code}${"\n\n"}It expires in ${input.minutes} minutes. If you did not ask for it, ignore this e-mail.`,
  };
}

/** A68: a code by e-mail to go on today when the WhatsApp code does not arrive */
export function confirmCodeMail(input: { to: string; name: string; code: string; minutes: number }): Mail {
  const hi = input.name ? `Hi ${esc(input.name)},` : "Hi,";
  return {
    to: input.to,
    subject: `${input.code} is your Laambad confirmation code`,
    html: layout(
      "Confirm it is you",
      `<p style="margin:0 0 8px;line-height:1.5">${hi}</p>
<p style="margin:0;line-height:1.5">The WhatsApp code did not reach you? Enter this code on Laambad to go on for today:</p>
${codeBlock(input.code)}
<p style="margin:0;font-size:13px;color:#64748b;line-height:1.5">The code expires in ${input.minutes} minutes and works once. We will ask for your WhatsApp number again at a later sign-in.</p>`
    ),
    text: `${input.name ? `Hi ${input.name},` : "Hi,"}

Your Laambad confirmation code: ${input.code}

It expires in ${input.minutes} minutes. If you did not ask for it, ignore this e-mail.`,
  };
}

/**
 * A4: a general notice (enrolment, payment, certificate, book, reminder) with one button.
 * Every value is escaped; links are built by the server.
 */
export function noticeMail(input: {
  to: string;
  name: string;
  subject: string;
  title: string;
  lines: string[];
  cta?: { label: string; url: string };
  unsubscribeUrl?: string;
}): Mail {
  const hi = input.name ? `Hi ${esc(input.name)},` : "Hi,";
  const body = input.lines.map((l) => `<p style="margin:0 0 10px;line-height:1.55">${esc(l)}</p>`).join("\n");
  const button = input.cta
    ? `<p style="text-align:center;margin:20px 0 4px"><a href="${esc(input.cta.url)}" style="display:inline-block;background:#FF8F00;color:#0B1F3A;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px">${esc(input.cta.label)}</a></p>`
    : "";
  const footer = input.unsubscribeUrl
    ? `You receive learning reminders from Laambad. <a href="${esc(input.unsubscribeUrl)}" style="color:#64748b">Stop these reminders</a>.`
    : "This is an automatic message about your Laambad account.";
  return {
    to: input.to,
    subject: input.subject,
    html: layout(input.title, `<p style="margin:0 0 10px;line-height:1.5">${hi}</p>
${body}
${button}`, footer),
    text: [
      input.name ? `Hi ${input.name},` : "Hi,",
      "",
      ...input.lines,
      ...(input.cta ? ["", `${input.cta.label}: ${input.cta.url}`] : []),
      ...(input.unsubscribeUrl ? ["", `Stop these reminders: ${input.unsubscribeUrl}`] : []),
    ].join("\n"),
  };
}
