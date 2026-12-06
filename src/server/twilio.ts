/**
 * A48 — WhatsApp through Twilio (Messaging Service + approved Content templates).
 *
 * Plain fetch to the Twilio REST API (no `twilio` npm package): send a template message and check the
 * X-Twilio-Signature of the status webhook. Everything is off until the keys are set, so nothing changes
 * for the site before Twilio is configured.
 *
 * Env (Vercel):
 *   TWILIO_ACCOUNT_SID            AC…
 *   TWILIO_API_KEY / TWILIO_API_SECRET   SK… + secret (preferred); without them the Auth Token is used to send
 *   TWILIO_AUTH_TOKEN             checks the webhook signature (required for delivery updates + e-mail fallback)
 *   TWILIO_MESSAGING_SERVICE_SID  MG…
 *   WA_TPL_LOGIN_CODE             HX… authentication template, {{1}} = code (also used for number checks)
 *   WA_TPL_PASSWORD_RESET         HX… authentication template, {{1}} = code (falls back to WA_TPL_LOGIN_CODE)
 *   WA_TPL_ACCOUNT_ALERT          HX… utility template, {{1}} = first name, {{2}} = message
 *   APP_URL / NEXT_PUBLIC_APP_URL https://laambad.online (status callback URL)
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export type WaTemplate = "loginCode" | "passwordReset" | "verifyWhatsapp" | "accountAlert";

function basicAuth() {
  const account = env("TWILIO_ACCOUNT_SID");
  const key = env("TWILIO_API_KEY") && env("TWILIO_API_SECRET");
  const user = key ? env("TWILIO_API_KEY") : account;
  const pass = key ? env("TWILIO_API_SECRET") : env("TWILIO_AUTH_TOKEN");
  return `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`;
}

const env = (k: string) => process.env[k]?.trim() || "";

export function siteUrl() {
  return (env("NEXT_PUBLIC_APP_URL") || env("APP_URL") || "https://laambad.online").replace(/\/$/, "");
}

export const TWILIO_STATUS_PATH = "/api/webhooks/twilio-status";

/**
 * A58: the approved OTP template the site created itself (laambad_otp_code, see wa-templates.ts). Once it is
 * found approved it is used for every code instead of WA_TPL_LOGIN_CODE / WA_TPL_PASSWORD_RESET.
 */
let approvedCodeSid = "";
export function rememberCodeTemplate(sid: string | null) {
  approvedCodeSid = sid && /^HX[0-9a-f]{32}$/i.test(sid) ? sid : "";
}

function templateSid(t: WaTemplate): string {
  if (t === "accountAlert") return env("WA_TPL_ACCOUNT_ALERT");
  if (approvedCodeSid) return approvedCodeSid;
  if (t === "passwordReset") return env("WA_TPL_PASSWORD_RESET") || env("WA_TPL_LOGIN_CODE");
  return env("WA_TPL_LOGIN_CODE");
}

/** account + a way to authenticate + the Messaging Service */
export function twilioConfigured() {
  const auth = (env("TWILIO_API_KEY") && env("TWILIO_API_SECRET")) || env("TWILIO_AUTH_TOKEN");
  return !!(env("TWILIO_ACCOUNT_SID") && auth && env("TWILIO_MESSAGING_SERVICE_SID"));
}

/**
 * A51: when Twilio refuses the ACCOUNT itself (wrong token, KYC / compliance not approved, suspended: HTTP 401 /
 * 403), WhatsApp switches itself off for 10 minutes on this server: no sign-up check, no WhatsApp code option,
 * no sends — everything goes by e-mail. A bad number (400) does not count.
 */
const ACCOUNT_BLOCK_MS = 10 * 60_000;
let accountBlockedUntil = 0;
export function twilioAccountBlocked() {
  return Date.now() < accountBlockedUntil;
}
function noteAccountRefusal(status: number) {
  if (status === 401 || status === 403) {
    accountBlockedUntil = Date.now() + ACCOUNT_BLOCK_MS;
    console.error("[twilio] the account was refused — WhatsApp off for 10 minutes (check the token / Trust Hub KYC)");
  }
}

/** Twilio is set up, working, and this template has a Content SID */
export function twilioTemplateReady(t: WaTemplate) {
  return twilioConfigured() && !twilioAccountBlocked() && /^HX[0-9a-f]{32}$/i.test(templateSid(t));
}

/** delivery updates only work when the webhook signature can be checked */
export function twilioWebhookReady() {
  return !!env("TWILIO_AUTH_TOKEN");
}

/** template variables: no new lines / tabs / long runs of spaces, limited length */
export function waVar(s: string, max: number) {
  const t = String(s ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t || "-";
}

export class TwilioError extends Error {
  constructor(
    message: string,
    readonly code: string | null
  ) {
    super(message);
  }
}

/**
 * Sends one approved template to a WhatsApp number (digits in E.164, with or without "+").
 * Returns the Message SID (SM…). Throws TwilioError when Twilio refuses (bad number, template, limits).
 */
export async function sendWhatsappTemplate(opts: { to: string; template: WaTemplate; variables: Record<string, string>; contentSid?: string }) {
  // A49: an event template passes its own Content SID (found by name, see wa-templates.ts)
  const contentSid = opts.contentSid || templateSid(opts.template);
  if (!twilioConfigured() || !/^HX[0-9a-f]{32}$/i.test(contentSid)) throw new TwilioError(`twilio template ${opts.template} not configured`, null);
  if (twilioAccountBlocked()) throw new TwilioError("twilio account refused recently (off for a few minutes)", "account");
  const digits = String(opts.to).replace(/\D/g, "");
  if (!/^[1-9]\d{7,14}$/.test(digits)) throw new TwilioError("invalid WhatsApp number", null);

  const account = env("TWILIO_ACCOUNT_SID");
  const form = new URLSearchParams({
    To: `whatsapp:+${digits}`,
    MessagingServiceSid: env("TWILIO_MESSAGING_SERVICE_SID"),
    ContentSid: contentSid,
    ContentVariables: JSON.stringify(opts.variables),
  });
  if (twilioWebhookReady()) form.set("StatusCallback", `${siteUrl()}${TWILIO_STATUS_PATH}`);

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(account)}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: basicAuth(),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as { sid?: string; code?: number; message?: string };
  if (!res.ok || !data.sid) {
    noteAccountRefusal(res.status);
    // never include the number or variables (a code!) in logs
    throw new TwilioError(`twilio ${res.status}: ${String(data.message ?? "").slice(0, 160)}`, data.code != null ? String(data.code) : null);
  }
  return data.sid;
}

/**
 * A49: every Content template with its names (friendly name + WhatsApp name) and WhatsApp approval status
 * ("approved", "pending", "rejected", … or "unknown"). GET content.twilio.com/v1/ContentAndApprovals, all pages.
 */
export async function twilioContentList(): Promise<{ sid: string; names: string[]; status: string }[]> {
  if (!twilioConfigured() || twilioAccountBlocked()) return [];
  const out: { sid: string; names: string[]; status: string }[] = [];
  let url: string | null = "https://content.twilio.com/v1/ContentAndApprovals?PageSize=500";
  for (let page = 0; url && page < 10; page++) {
    const res: Response = await fetch(url, { headers: { Authorization: basicAuth() }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      noteAccountRefusal(res.status);
      throw new TwilioError(`twilio content ${res.status}`, null);
    }
    type Ar = { name?: string; status?: string; whatsapp?: { name?: string; status?: string } };
    const data = (await res.json()) as { contents?: { sid?: string; friendly_name?: string; approval_requests?: Ar }[]; meta?: { next_page_url?: string | null } };
    for (const c of data.contents ?? []) {
      if (!c.sid) continue;
      const ar = c.approval_requests ?? {};
      const names = [c.friendly_name, ar.name, ar.whatsapp?.name].filter((n): n is string => !!n);
      out.push({ sid: c.sid, names, status: String(ar.status ?? ar.whatsapp?.status ?? "unknown").toLowerCase() });
    }
    const next = data.meta?.next_page_url;
    url = next && next.startsWith("https://content.twilio.com/") ? next : null;
  }
  return out;
}

/**
 * A58: creates a WhatsApp AUTHENTICATION template (Meta's fixed text "<code> is your verification code. For your
 * security, do not share this code. This code expires in N minutes." + a "Copy code" button) and submits it to
 * WhatsApp for approval. {{1}} = the code when it is sent. Returns the new Content SID and the approval status.
 */
export async function twilioCreateAuthTemplate(name: string, minutes: number) {
  if (!twilioConfigured() || twilioAccountBlocked()) throw new TwilioError("twilio not configured", null);
  const res = await fetch("https://content.twilio.com/v1/Content", {
    method: "POST",
    headers: { Authorization: basicAuth(), "Content-Type": "application/json" },
    body: JSON.stringify({
      friendly_name: name,
      language: "en",
      types: {
        "whatsapp/authentication": {
          add_security_recommendation: true,
          code_expiration_minutes: minutes,
          actions: [{ type: "COPY_CODE", copy_code_text: "Copy code" }],
        },
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
  if (!res.ok || !data.sid) {
    noteAccountRefusal(res.status);
    throw new TwilioError(`twilio content ${res.status}: ${String(data.message ?? "").slice(0, 160)}`, data.code != null ? String(data.code) : null);
  }
  return { sid: data.sid, ...(await twilioSubmitForWhatsapp(data.sid, name, "AUTHENTICATION")) };
}

/**
 * A60: creates a WhatsApp UTILITY template — body with {{1}}, {{2}} … + one link button — and submits it to
 * WhatsApp for approval. `samples` = example values for {{1}}, {{2}} … (Meta needs them to review).
 */
export async function twilioCreateUtilityTemplate(name: string, t: { body: string; button: string; url: string; samples: string[] }) {
  if (!twilioConfigured() || twilioAccountBlocked()) throw new TwilioError("twilio not configured", null);
  const variables = Object.fromEntries(t.samples.map((v, i) => [String(i + 1), v]));
  const res = await fetch("https://content.twilio.com/v1/Content", {
    method: "POST",
    headers: { Authorization: basicAuth(), "Content-Type": "application/json" },
    body: JSON.stringify({
      friendly_name: name,
      language: "en",
      variables,
      types: {
        "twilio/call-to-action": { body: t.body, actions: [{ type: "URL", title: t.button, url: t.url }] },
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
  if (!res.ok || !data.sid) {
    noteAccountRefusal(res.status);
    throw new TwilioError(`twilio content ${res.status}: ${String(data.message ?? "").slice(0, 160)}`, data.code != null ? String(data.code) : null);
  }
  return { sid: data.sid, ...(await twilioSubmitForWhatsapp(data.sid, name, "UTILITY")) };
}

/** A58: asks WhatsApp (Meta) to approve a Content template under this name + category */
export async function twilioSubmitForWhatsapp(sid: string, name: string, category: "AUTHENTICATION" | "UTILITY") {
  const res = await fetch(`https://content.twilio.com/v1/Content/${encodeURIComponent(sid)}/ApprovalRequests/whatsapp`, {
    method: "POST",
    headers: { Authorization: basicAuth(), "Content-Type": "application/json" },
    body: JSON.stringify({ name, category }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as { status?: string; rejection_reason?: string; message?: string };
  if (!res.ok) return { status: "not submitted", detail: `HTTP ${res.status}${data.message ? ` — ${String(data.message).slice(0, 160)}` : ""}` };
  return { status: String(data.status ?? "received").toLowerCase(), detail: data.rejection_reason ? String(data.rejection_reason) : "" };
}

/**
 * X-Twilio-Signature check: base64(HMAC-SHA1(auth token, url + every POST param name+value sorted by name)).
 * https://www.twilio.com/docs/usage/webhooks/webhooks-security
 */
export function validTwilioSignature(signature: string | null, url: string, params: URLSearchParams) {
  const token = env("TWILIO_AUTH_TOKEN");
  if (!token || !signature) return false;
  const keys = [...new Set(params.keys())].sort();
  let data = url;
  for (const k of keys) for (const v of params.getAll(k)) data += k + v;
  const expected = createHmac("sha1", token).update(data, "utf8").digest();
  const given = Buffer.from(signature, "base64");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// ───────────────────────── A55: health check for the admin page ─────────────────────────

export type TwilioCheck = { ok: boolean | null; label: string; detail: string };

async function twilioGet(url: string, auth: string) {
  try {
    const res = await fetch(url, { headers: { Authorization: auth }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, data };
  } catch (e) {
    return { status: 0, data: { message: (e as Error).message } };
  }
}

const httpWhy = (status: number, data: Record<string, unknown>) =>
  status === 0 ? `no answer from Twilio (${String(data.message ?? "network")})` : `HTTP ${status}${data.message ? ` — ${String(data.message).slice(0, 140)}` : ""}`;

/**
 * A55: read-only checks an admin can run after Twilio is fixed — no message is sent, no secret is returned.
 * Account + the keys used to send, the Auth Token (webhook signatures), the Messaging Service, and the code
 * template's WhatsApp approval. Trust Hub / KYC refusals only show when a message is sent: see the
 * recent sends on the same page (message_log) or use Settings → WhatsApp → Confirm.
 */
export async function twilioHealth() {
  const account = env("TWILIO_ACCOUNT_SID");
  const keys = {
    TWILIO_ACCOUNT_SID: !!account,
    TWILIO_API_KEY: !!env("TWILIO_API_KEY"),
    TWILIO_API_SECRET: !!env("TWILIO_API_SECRET"),
    TWILIO_AUTH_TOKEN: !!env("TWILIO_AUTH_TOKEN"),
    TWILIO_MESSAGING_SERVICE_SID: !!env("TWILIO_MESSAGING_SERVICE_SID"),
    WA_TPL_LOGIN_CODE: /^HX[0-9a-f]{32}$/i.test(env("WA_TPL_LOGIN_CODE")),
    WA_TPL_PASSWORD_RESET: /^HX[0-9a-f]{32}$/i.test(env("WA_TPL_PASSWORD_RESET")),
    WA_TPL_ACCOUNT_ALERT: /^HX[0-9a-f]{32}$/i.test(env("WA_TPL_ACCOUNT_ALERT")),
  };
  const checks: TwilioCheck[] = [];
  const base = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(account)}.json`;

  if (!twilioConfigured()) {
    checks.push({ ok: false, label: "Keys", detail: "TWILIO_ACCOUNT_SID, a key (API key + secret or Auth Token) and TWILIO_MESSAGING_SERVICE_SID are needed" });
  } else {
    // 1. the keys the site sends with
    const usesApiKey = !!(env("TWILIO_API_KEY") && env("TWILIO_API_SECRET"));
    const a = await twilioGet(base, basicAuth());
    if (a.status === 200) {
      const st = String(a.data.status ?? "unknown");
      checks.push({
        ok: st === "active",
        label: `Sending keys (${usesApiKey ? "API key" : "Auth Token"})`,
        detail: `accepted — account ${st}${a.data.type ? `, ${String(a.data.type)}` : ""}`,
      });
    } else {
      checks.push({ ok: false, label: `Sending keys (${usesApiKey ? "API key" : "Auth Token"})`, detail: httpWhy(a.status, a.data) });
    }

    // 2. the Auth Token on its own (it signs the delivery webhook) — only when an API key does the sending
    if (usesApiKey) {
      if (!env("TWILIO_AUTH_TOKEN")) {
        checks.push({ ok: false, label: "Auth Token", detail: "not set — delivery updates and the e-mail fallback cannot be checked" });
      } else {
        const t = await twilioGet(base, `Basic ${Buffer.from(`${account}:${env("TWILIO_AUTH_TOKEN")}`).toString("base64")}`);
        checks.push({
          ok: t.status === 200,
          label: "Auth Token (webhook signatures)",
          detail: t.status === 200 ? "accepted" : `${httpWhy(t.status, t.data)} — the token in Vercel is not this account's Live Auth Token`,
        });
      }
    }

    // 3. the Messaging Service (holds the WhatsApp sender)
    const mg = env("TWILIO_MESSAGING_SERVICE_SID");
    const m = await twilioGet(`https://messaging.twilio.com/v1/Services/${encodeURIComponent(mg)}`, basicAuth());
    if (m.status === 200) {
      const cb = String(m.data.status_callback ?? "");
      checks.push({ ok: true, label: "Messaging Service", detail: `found — ${String(m.data.friendly_name ?? mg)}` });
      checks.push({
        ok: twilioWebhookReady() ? true : null,
        label: "Delivery webhook",
        detail: `each message asks Twilio to report to ${siteUrl()}${TWILIO_STATUS_PATH}${cb && cb !== `${siteUrl()}${TWILIO_STATUS_PATH}` ? ` (the service's own callback is ${cb})` : ""}`,
      });
    } else {
      checks.push({ ok: false, label: "Messaging Service", detail: httpWhy(m.status, m.data) });
    }

    // 4. the code template (sign-up check, sign-in codes, Settings → Confirm)
    const hx = templateSid("loginCode");
    if (!/^HX[0-9a-f]{32}$/i.test(hx)) {
      checks.push({ ok: false, label: "Code template", detail: "WA_TPL_LOGIN_CODE is not set (HX…)" });
    } else {
      const c = await twilioGet(`https://content.twilio.com/v1/Content/${encodeURIComponent(hx)}/ApprovalRequests`, basicAuth());
      const wa = (c.data.whatsapp ?? {}) as { status?: string; rejection_reason?: string; category?: string; name?: string };
      const st = String(wa.status ?? (c.status === 200 ? "unknown" : "")).toLowerCase();
      // A55: language + type of the template (error 63027 = no approved template in this language for the sender)
      const d = await twilioGet(`https://content.twilio.com/v1/Content/${encodeURIComponent(hx)}`, basicAuth());
      const types = d.status === 200 ? Object.keys((d.data.types ?? {}) as object).join(", ") : "";
      const info = [
        wa.name || (d.data.friendly_name as string | undefined),
        d.data.language ? `language ${String(d.data.language)}` : "",
        types ? `type ${types}` : "",
        wa.category ? `category ${String(wa.category).toLowerCase()}` : "",
      ].filter(Boolean).join(" · ");
      checks.push({
        ok: c.status === 200 ? st === "approved" : false,
        label: "Code template (WA_TPL_LOGIN_CODE)",
        detail: c.status === 200 ? `WhatsApp: ${st}${wa.rejection_reason ? ` — ${wa.rejection_reason}` : ""}${info ? ` — ${info}` : ""}` : httpWhy(c.status, c.data),
      });
    }
  }

  return {
    configured: twilioConfigured(),
    blocked_now: twilioAccountBlocked(),
    keys,
    checks,
    all_ok: checks.length > 0 && checks.every((c) => c.ok !== false),
  };
}

/**
 * A55c: one sent message as Twilio stored it (admin diagnosis of failures): status, error, the sender used.
 * The recipient is masked; nothing else personal is returned.
 */
export async function twilioMessageInfo(sid: string) {
  if (!twilioConfigured() || !/^(SM|MM)[0-9a-f]{32}$/i.test(sid)) return null;
  const account = env("TWILIO_ACCOUNT_SID");
  const r = await twilioGet(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(account)}/Messages/${sid}.json`, basicAuth());
  if (r.status !== 200) return { sid, error: httpWhy(r.status, r.data) };
  const to = String(r.data.to ?? "");
  return {
    sid,
    status: String(r.data.status ?? ""),
    error_code: r.data.error_code != null ? String(r.data.error_code) : null,
    error_message: r.data.error_message ? String(r.data.error_message).slice(0, 300) : null,
    from: String(r.data.from ?? ""),
    to: to.replace(/\d(?=\d{3})/g, "•"),
    messaging_service: r.data.messaging_service_sid ? String(r.data.messaging_service_sid) : null,
    date: String(r.data.date_created ?? ""),
  };
}
