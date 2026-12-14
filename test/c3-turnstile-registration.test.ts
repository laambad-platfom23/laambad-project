/**
 * C3 — the Turnstile bot check on sign-up, with both keys set. Cloudflare is the local stand-in.
 * Without keys the check is skipped: every other test file registers without a token.
 */
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { api, json } from "./harness/api";
import { installTurnstileStub, VALID_TURNSTILE_TOKEN } from "./harness/turnstile-stub";

const turnstile = installTurnstileStub();

let seq = 0;
function fresh() {
  seq += 1;
  return { email: `c3b-${seq}-${Date.now()}@example.test`, ip: `198.51.200.${seq}` };
}

function register(extra: Record<string, unknown>) {
  const { email, ip } = fresh();
  const res = api("POST", "auth/register", {
    body: { name: "C3 Bot Check", email, password: "Test-password-1", accept_terms: true, ...extra },
    headers: { "x-forwarded-for": ip },
  });
  return { res, email, ip };
}

async function errorCode(res: Response) {
  return (await json<{ error: { code: string } }>(res)).error.code;
}

async function accountExists(email: string) {
  return (await prisma.user.count({ where: { email } })) > 0;
}

describe("C3: sign-up needs a Turnstile token when the keys are set", () => {
  it("no token → 400 bot_check_failed, and no account is made", async () => {
    const { res, email } = register({});
    const r = await res;
    expect(r.status).toBe(400);
    expect(await errorCode(r)).toBe("bot_check_failed");
    expect(await accountExists(email)).toBe(false);
  });

  it("a token Cloudflare rejects → 400 bot_check_failed, and no account is made", async () => {
    const { res, email } = register({ turnstile_token: "forged" });
    const r = await res;
    expect(r.status).toBe(400);
    expect(await errorCode(r)).toBe("bot_check_failed");
    expect(await accountExists(email)).toBe(false);
  });

  it("a valid token → 201; Cloudflare was asked with our secret, the token and the caller's address", async () => {
    const { res, email, ip } = register({ turnstile_token: VALID_TURNSTILE_TOKEN });
    expect((await res).status).toBe(201);
    expect(await accountExists(email)).toBe(true);
    expect(turnstile.calls.at(-1)).toEqual({ secret: "test-turnstile-secret", response: VALID_TURNSTILE_TOKEN, remoteip: ip });
  });

  it("Cloudflare unreachable → 503 bot_check_unavailable, and no account is made", async () => {
    turnstile.goDown();
    try {
      const { res, email } = register({ turnstile_token: VALID_TURNSTILE_TOKEN });
      const r = await res;
      expect(r.status).toBe(503);
      expect(await errorCode(r)).toBe("bot_check_unavailable");
      expect(await accountExists(email)).toBe(false);
    } finally {
      turnstile.comeBack();
    }
  });
});
