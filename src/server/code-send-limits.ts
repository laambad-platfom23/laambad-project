/**
 * C3: every code send is limited per destination — the normalised phone number or e-mail address the code
 * goes to — on top of the per-IP limits of the routes, whatever account or address asks.
 *
 * - CODE_SENDS_PER_HOUR in one fixed hour and CODE_SENDS_PER_DAY in one fixed (UTC) day, counted per send
 *   path (sign-up / re-verify WhatsApp code, phone-code sign-in, login-code, e-mail verification,
 *   forgot-password, the A68 e-mail code), on the C1 limiter table (keys are HMACs: no phone or e-mail stored).
 * - A refused send is taken back, so hammering the limit does not use up the day for the owner.
 * - Over the limit: the C1 429 too_many_requests with Retry-After.
 * - forgot-password and login-code count before the account is looked up and never take a send back, so a
 *   known and an unknown e-mail get exactly the same answers (the limited answer hides the account too).
 *   Each path counts on its own key: the authenticated paths (which only exist for real accounts) never
 *   move the count those two public paths see.
 * - Fail-open like C1: if the limiter table cannot be reached the send goes ahead (logged).
 */
import { Err } from "@/lib/api/errors";
import { countHit, uncountHit, type Hit } from "@/server/rate-limit";
import { normalizeSomaliMobile } from "@/server/waafipay";

export const CODE_SENDS_PER_HOUR = 3;
export const CODE_SENDS_PER_DAY = 10;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export type CodeSendPath = "whatsapp-verify" | "phone-code" | "login-code" | "verify-email" | "forgot-password" | "whatsapp-later";

/** Where the code goes: an e-mail address, or a phone number (any format with its country code, or Somali local). */
export type CodeDestination = { email: string } | { phone: string };

/** The destination as one string: e-mails trimmed and lower-cased; phones as E.164 digits. */
export function normaliseDestination(d: CodeDestination): string {
  if ("email" in d) return `email:${d.email.trim().toLowerCase()}`;
  const digits = d.phone.replace(/\D/g, "").replace(/^00/, "");
  return `phone:${normalizeSomaliMobile(digits) ?? digits}`;
}

/** A counted send: `release()` takes it back when no code went out after all. */
export type CodeSend = { release(): Promise<void> };

/** Count one code send to `destination` on `path`; throws 429 (with Retry-After) over the hour or day limit. */
export async function limitCodeSend(path: CodeSendPath, destination: CodeDestination, opts: { now?: Date } = {}): Promise<CodeSend> {
  const dest = normaliseDestination(destination);
  // two logical keys: a day window and an hour window can start at the same instant (midnight)
  const windows = [
    { key: `code-send-h:${path}:${dest}`, ms: HOUR_MS, max: CODE_SENDS_PER_HOUR },
    { key: `code-send-d:${path}:${dest}`, ms: DAY_MS, max: CODE_SENDS_PER_DAY },
  ];
  const hits: { key: string; hit: Hit; max: number }[] = [];
  for (const w of windows) {
    const hit = await countHit(w.key, w.ms, opts);
    if (hit) hits.push({ key: w.key, hit, max: w.max }); // null: the table failed, fail open (logged)
  }
  const release = async () => {
    for (const h of hits) await uncountHit(h.key, h.hit);
  };
  const over = hits.filter((h) => h.hit.hits > h.max);
  if (over.length) {
    await release();
    throw Err.tooManyRequests(Math.max(...over.map((h) => h.hit.retryAfterSecs)));
  }
  return { release };
}
