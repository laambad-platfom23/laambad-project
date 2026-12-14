/**
 * C3: the Cloudflare Turnstile bot check on sign-up. The browser widget gives a one-time token; the server
 * asks Cloudflare whether it is valid before an account is made. Skipped when the keys are unset (the startup
 * configuration warns once), so previews and tests run without it.
 */
import { ApiError } from "@/lib/api/errors";
import { startupConfig } from "@/lib/config/runtime";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
/** Cloudflare's tokens are at most 2048 characters */
const MAX_TOKEN_LENGTH = 2048;
const TIMEOUT_MS = 8_000;

const failed = () =>
  new ApiError(400, "bot_check_failed", "The security check did not pass. Please complete it again and retry.");
const unavailable = () =>
  new ApiError(503, "bot_check_unavailable", "The security check is not available right now. Please try again shortly.");

/** Throws 400 `bot_check_failed` for a missing or rejected token, 503 when Cloudflare cannot be asked. */
export async function requireTurnstile(token: unknown, ip: string): Promise<void> {
  const secret = startupConfig().turnstileSecret;
  if (!secret) return;
  if (typeof token !== "string" || !token || token.length > MAX_TOKEN_LENGTH) throw failed();

  let outcome: { success?: unknown };
  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`siteverify HTTP ${res.status}`);
    outcome = (await res.json()) as { success?: unknown };
  } catch (e) {
    console.error("[turnstile]", (e as Error)?.message);
    throw unavailable();
  }
  if (outcome?.success !== true) throw failed();
}
