/**
 * C3 — a local Cloudflare Turnstile stand-in. `installTurnstileStub()` sets test keys and replaces `fetch` for
 * Cloudflare's challenge host only (every other fetch goes through unchanged), so no test ever reaches the real
 * siteverify. Only `VALID_TURNSTILE_TOKEN` passes; each call is recorded.
 *
 * Install it before the first request of the file: the keys are read once per process (src/lib/config/runtime.ts).
 *
 *   const turnstile = installTurnstileStub();
 *   …
 *   expect(turnstile.calls[0].response).toBe(VALID_TURNSTILE_TOKEN);
 */
import { afterAll, vi } from "vitest";

export const TEST_TURNSTILE_SECRET = "test-turnstile-secret";
export const VALID_TURNSTILE_TOKEN = "turnstile-token-that-passes";

const CLOUDFLARE_HOST = /^challenges\.cloudflare\.com$/i;

export type TurnstileCall = { secret: string | null; response: string | null; remoteip: string | null };

export function installTurnstileStub() {
  const state = { calls: [] as TurnstileCall[], down: false };
  const realFetch = globalThis.fetch;
  process.env.TURNSTILE_SECRET_KEY = TEST_TURNSTILE_SECRET;
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "test-turnstile-site-key";

  const stub = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!CLOUDFLARE_HOST.test(new URL(url).hostname)) return realFetch(input, init);
    const form = new URLSearchParams(String(init?.body ?? ""));
    const call = { secret: form.get("secret"), response: form.get("response"), remoteip: form.get("remoteip") };
    state.calls.push(call);
    if (state.down) throw new TypeError("fetch failed");
    const success = call.secret === TEST_TURNSTILE_SECRET && call.response === VALID_TURNSTILE_TOKEN;
    return Response.json(success ? { success: true } : { success: false, "error-codes": ["invalid-input-response"] });
  };
  vi.stubGlobal("fetch", stub);

  afterAll(() => {
    vi.unstubAllGlobals();
    delete process.env.TURNSTILE_SECRET_KEY;
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  });

  return {
    calls: state.calls,
    /** the next siteverify calls fail at the network, as when Cloudflare cannot be reached */
    goDown: () => {
      state.down = true;
    },
    comeBack: () => {
      state.down = false;
    },
  };
}
