/**
 * A48 — one place that decides WhatsApp or e-mail for a message, logs WhatsApp sends (message_log) and
 * falls back to e-mail (Resend) when WhatsApp fails — at once (Twilio refused) or later (status webhook
 * says failed / undelivered).
 *
 * Safety rules:
 *  - Sign-in / reset codes go to WhatsApp ONLY when the person chose it (users.notify_channel) AND proved
 *    that exact number with a code (users.whatsapp_verified_phone = whatsapp_phone) AND WhatsApp is not off.
 *    Everyone else keeps getting codes by e-mail exactly as before.
 *  - The code itself is never logged; the e-mail fallback copy in message_log.payload is AES-256-GCM
 *    encrypted, kept only when no e-mail went out yet, and cleared once delivered / used / fallen back.
 *  - Every DB step here tolerates the A48 SQL not being applied (then: e-mail as today).
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { prisma, newId } from "@/lib/db";
import { loginCodeMail, noticeMail, resetPasswordMail, sendEmail } from "@/server/email";
import { setCodeChannel, type CodeChannel } from "@/server/email-codes";
import { channelOn } from "@/server/notification-rules";
import { codeTemplateSid, templateSidIfApproved, type WaMessage } from "@/server/wa-templates";
import {
  sendWhatsappTemplate,
  siteUrl,
  TWILIO_STATUS_PATH,
  twilioTemplateReady,
  validTwilioSignature,
  waVar,
  type WaTemplate,
} from "@/server/twilio";

// ───────────────────────── encrypted payload ─────────────────────────

function payloadKey() {
  const s = process.env.EMAIL_CODE_SECRET || process.env.JWT_SECRET || "development-only-replace-with-openssl-rand-base64-48";
  return createHash("sha256").update(`message-log:${s}`).digest();
}

function seal(obj: unknown): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", payloadKey(), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}

function unseal<T>(s: string | null): T | null {
  if (!s) return null;
  try {
    const b = Buffer.from(s, "base64");
    const d = createDecipheriv("aes-256-gcm", payloadKey(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8")) as T;
  } catch {
    return null;
  }
}

// ───────────────────────── message_log ─────────────────────────

async function logWhatsapp(input: { userId: string; template: string; sid: string; payload?: unknown; codeId?: string }) {
  await prisma.$executeRaw`INSERT INTO message_log (id, user_id, channel, template, provider_id, status, payload, code_id)
      VALUES (${newId()}::uuid, ${input.userId}::uuid, 'whatsapp', ${input.template}, ${input.sid}, 'queued',
              ${input.payload === undefined ? null : seal(input.payload)}, ${input.codeId ?? null}::uuid)`.catch((e) =>
    console.error("[message_log]", (e as { code?: string })?.code ?? (e as Error)?.message)
  );
}

// ───────────────────────── who gets codes on WhatsApp ─────────────────────────

/** The verified WhatsApp number codes may go to, and the person's choice. Never throws. */
export async function codeTarget(userId: string): Promise<{ channel: CodeChannel; number: string | null }> {
  try {
    const r = (await prisma.$queryRaw`
      SELECT notify_channel, whatsapp_phone, whatsapp_verified_phone, whatsapp_off_at
        FROM users WHERE id = ${userId}::uuid`) as {
      notify_channel: string;
      whatsapp_phone: string | null;
      whatsapp_verified_phone: string | null;
      whatsapp_off_at: Date | null;
    }[];
    const u = r[0];
    const channel: CodeChannel = u?.notify_channel === "whatsapp" || u?.notify_channel === "both" ? u.notify_channel : "email";
    const ok = !!u && channel !== "email" && !u.whatsapp_off_at && !!u.whatsapp_phone && u.whatsapp_verified_phone === u.whatsapp_phone;
    return ok ? { channel, number: u.whatsapp_phone } : { channel: "email", number: null };
  } catch {
    return { channel: "email", number: null };
  }
}

type CodePayload = { kind: "code"; purpose: "login" | "reset_password"; code: string; minutes: number; link?: string };
type AlertPayload = { kind: "alert"; ev: { kind: string; ref: string; title: string; body: string; link?: string } };

function codeMail(user: { email: string; name: string }, p: CodePayload) {
  return p.purpose === "reset_password"
    ? resetPasswordMail({ to: user.email, name: user.name, code: p.code, link: p.link || `${siteUrl()}/forgot-password`, minutes: p.minutes })
    : loginCodeMail({ to: user.email, name: user.name, code: p.code, minutes: p.minutes });
}

/**
 * Sends a sign-in or password-reset code: WhatsApp (if chosen + verified), else / also e-mail.
 * ok = at least one way worked. Records the way on the code (email_codes.channel).
 */
export async function deliverCode(input: {
  user: { id: string; name: string; email: string };
  purpose: "login" | "reset_password";
  codeId: string;
  code: string;
  minutes: number;
  link?: string;
}): Promise<{ ok: boolean; channel: CodeChannel }> {
  const template: WaTemplate = input.purpose === "reset_password" ? "passwordReset" : "loginCode";
  // A58: the site's own approved OTP template (laambad_otp_code) wins over WA_TPL_LOGIN_CODE
  const otpSid = await codeTemplateSid().catch(() => null);
  const target = twilioTemplateReady(template) ? await codeTarget(input.user.id) : { channel: "email" as const, number: null };
  const payload: CodePayload = { kind: "code", purpose: input.purpose, code: input.code, minutes: input.minutes, link: input.link };

  let waOk = false;
  if (target.number) {
    try {
      const sid = await sendWhatsappTemplate({ to: target.number, template, contentSid: otpSid ?? undefined, variables: { "1": input.code } });
      waOk = true;
      // keep an (encrypted) e-mail copy only when no e-mail goes out now
      await logWhatsapp({ userId: input.user.id, template, sid, codeId: input.codeId, payload: target.channel === "both" ? undefined : payload });
    } catch (e) {
      console.error("[whatsapp code] failed, falling back to e-mail:", (e as Error).message);
    }
  }
  let mailOk = false;
  if (!waOk || target.channel === "both") mailOk = (await sendEmail(codeMail(input.user, payload))).ok;

  const channel: CodeChannel = waOk && mailOk ? "both" : waOk ? "whatsapp" : "email";
  if (channel !== "email") await setCodeChannel(input.codeId, channel);
  return { ok: waOk || mailOk, channel };
}

/** A code that proves a WhatsApp number (Settings). No e-mail fallback: the point is to reach WhatsApp. */
export async function sendWhatsappCheckCode(userId: string, number: string, code: string, codeId: string) {
  const otpSid = await codeTemplateSid().catch(() => null);
  const sid = await sendWhatsappTemplate({ to: number, template: "verifyWhatsapp", contentSid: otpSid ?? undefined, variables: { "1": code } });
  await logWhatsapp({ userId, template: "verifyWhatsapp", sid, codeId });
}

// ───────────────────────── alerts (notifications) ─────────────────────────

export function alertsViaTwilio() {
  return twilioTemplateReady("accountAlert");
}

/** A49: the event's own approved template if it has one, else the general alert template, else null */
export async function pickWhatsappTemplate(wa: WaMessage | undefined): Promise<{ sid: string; wa: WaMessage } | "alert" | null> {
  if (wa) {
    const sid = await templateSidIfApproved(wa.template).catch(() => null);
    if (sid) return { sid, wa };
  }
  return alertsViaTwilio() ? "alert" : null;
}

/**
 * One notification on WhatsApp via Twilio. A49: with the event's own template ({{1}} first name, then wa.vars),
 * else the general alert ({{1}} first name, {{2}} message). Throws when Twilio refuses.
 */
export async function sendWhatsappAlert(
  user: { id: string; name: string | null; number: string },
  ev: AlertPayload["ev"],
  pick: { sid: string; wa: WaMessage } | "alert" = "alert"
) {
  const first = waVar((user.name ?? "").trim().split(/\s+/)[0] || "there", 60);
  let sid: string;
  let template: string;
  if (pick === "alert") {
    const text = `${ev.title}: ${ev.body}${ev.link ? ` ${siteUrl()}${ev.link}` : ""}`;
    sid = await sendWhatsappTemplate({ to: user.number, template: "accountAlert", variables: { "1": first, "2": waVar(text, 900) } });
    template = "accountAlert";
  } else {
    const variables: Record<string, string> = { "1": first };
    pick.wa.vars.forEach((v, i) => (variables[String(i + 2)] = waVar(v, 500)));
    sid = await sendWhatsappTemplate({ to: user.number, template: "accountAlert", contentSid: pick.sid, variables });
    template = pick.wa.template;
  }
  await logWhatsapp({ userId: user.id, template, sid, payload: { kind: "alert", ev } satisfies AlertPayload });
}

/**
 * The same notification by e-mail when WhatsApp failed. Claimed in email_log with the same key the normal
 * e-mail uses (user + kind + ref), so nobody gets it twice; only confirmed addresses, only when the admin
 * rule allows e-mail for this kind.
 */
export async function alertEmailFallback(userId: string, ev: AlertPayload["ev"]) {
  if (!(await channelOn(ev.kind, "email"))) return false;
  const u = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null, isActive: true, emailVerifiedAt: { not: null } },
    select: { name: true, email: true },
  });
  if (!u?.email) return false;
  const logId = newId();
  try {
    await prisma.emailLog.create({ data: { id: logId, userId, kind: ev.kind.slice(0, 40), refKey: ev.ref.slice(0, 120), createdAt: new Date() } });
  } catch {
    return false; // already e-mailed for this event
  }
  const sent = await sendEmail(
    noticeMail({
      to: u.email,
      name: u.name ?? "",
      subject: ev.title,
      title: ev.title,
      lines: ev.body.split(/\n+/).slice(0, 12),
      cta: { label: "Open Laambad", url: ev.link ? `${siteUrl()}${ev.link}` : siteUrl() },
    })
  );
  await prisma.emailLog.update({ where: { id: logId }, data: { ok: sent.ok } }).catch(() => undefined);
  return sent.ok;
}

// ───────────────────────── Twilio status webhook ─────────────────────────

const RANK: Record<string, number> = { accepted: 0, scheduled: 0, queued: 0, sending: 1, sent: 2, delivered: 3, read: 4, failed: 5, undelivered: 5, canceled: 5 };

/** POST /api/webhooks/twilio-status — Twilio sends every status change of a message we sent. */
export async function handleTwilioStatus(req: Request): Promise<Response> {
  const raw = await req.text();
  const params = new URLSearchParams(raw);
  if (!validTwilioSignature(req.headers.get("x-twilio-signature"), `${siteUrl()}${TWILIO_STATUS_PATH}`, params)) {
    return new Response("Invalid signature", { status: 403 });
  }
  const sid = params.get("MessageSid") || params.get("SmsSid") || "";
  const status = String(params.get("MessageStatus") || params.get("SmsStatus") || "").toLowerCase();
  const errorCode = params.get("ErrorCode")?.slice(0, 16) || null;
  if (!/^(SM|MM)[0-9a-f]{32}$/i.test(sid) || !(status in RANK)) return new Response("ok");

  let rows: { id: string; user_id: string | null; template: string; status: string; payload: string | null; code_id: string | null; fallback_at: Date | null }[];
  try {
    rows = (await prisma.$queryRaw`
      SELECT id, user_id, template, status, payload, code_id, fallback_at FROM message_log WHERE provider_id = ${sid}`) as typeof rows;
  } catch {
    return new Response("ok"); // A48 SQL not applied: nothing to update
  }
  const log = rows[0];
  if (!log) return new Response("ok");
  // updates can arrive out of order: never step back (e.g. "sent" after "delivered")
  if ((RANK[status] ?? 0) >= (RANK[log.status] ?? 0)) {
    const done = status === "delivered" || status === "read";
    await prisma.$executeRaw`UPDATE message_log SET status = ${status}, error_code = ${errorCode}, updated_at = now(),
        payload = CASE WHEN ${done} THEN NULL ELSE payload END
      WHERE id = ${log.id}::uuid`;
  }

  if ((status === "failed" || status === "undelivered") && log.user_id && log.payload && !log.fallback_at) {
    // claim the fallback once (Twilio may retry the webhook)
    const claimed = await prisma.$executeRaw`UPDATE message_log SET fallback_at = now(), payload = NULL
      WHERE id = ${log.id}::uuid AND fallback_at IS NULL`;
    if (claimed === 1) await fallBack(log.user_id, log.code_id, unseal<CodePayload | AlertPayload>(log.payload)).catch((e) => console.error("[twilio fallback]", (e as Error).message));
  }
  // housekeeping: no stored copy older than 2 days
  await prisma.$executeRaw`UPDATE message_log SET payload = NULL
     WHERE payload IS NOT NULL AND created_at < now() - interval '2 days'`.catch(() => undefined);
  return new Response("ok");
}

async function fallBack(userId: string, codeId: string | null, p: CodePayload | AlertPayload | null) {
  if (!p) return;
  if (p.kind === "alert") {
    await alertEmailFallback(userId, p.ev);
    return;
  }
  if (!codeId) return;
  // only while the code can still be used
  const live = (await prisma.$queryRaw`SELECT 1 AS ok FROM email_codes
      WHERE id = ${codeId}::uuid AND consumed_at IS NULL AND expires_at > now()`) as unknown[];
  if (!live.length) return;
  const u = await prisma.user.findFirst({ where: { id: userId, deletedAt: null, isActive: true }, select: { name: true, email: true } });
  if (!u?.email) return;
  const sent = await sendEmail(codeMail({ email: u.email, name: u.name ?? "" }, p));
  if (sent.ok) await setCodeChannel(codeId, "both");
}
