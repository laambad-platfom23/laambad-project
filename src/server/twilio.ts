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

function templateSid(t: WaTemplate): string {
  if (t === "accountAlert") return env("WA_TPL_ACCOUNT_ALERT");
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
