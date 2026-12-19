import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { issueEmailCode } from "@/server/email-codes";
import { api, json } from "./harness/api";
import { createUser, DEFAULT_PASSWORD } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

const WINDOW_SECS = 15 * 60;

let ipSeq = 0;
/** Each test signs in from its own address, so the per-IP limits of one test never reach another. */
function freshIp() {
  ipSeq += 1;
  return `198.51.${Math.floor(ipSeq / 250)}.${ipSeq % 250}`;
}

function login(identifier: string, password: string, ip: string) {
  return api("POST", "auth/login", { body: { email: identifier, password }, headers: { "x-forwarded-for": ip } });
}

async function failTimes(n: number, identifier: string, ip: string) {
  for (let i = 0; i < n; i++) expect((await login(identifier, "wrong-password", ip)).status).toBe(401);
}

describe("C2: sign-in lock-out per identifier", () => {
  it("the 11th failed sign-in within 15 minutes gets 429 too_many_requests with Retry-After", async () => {
    const user = await createUser();
    const ip = freshIp();
    await failTimes(10, user.email, ip);

    const res = await login(user.email, "wrong-password", ip);

    expect(res.status).toBe(429);
    expect((await json<{ error: { code: string } }>(res)).error.code).toBe("too_many_requests");
    const retryAfter = Number(res.headers.get("retry-after"));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(WINDOW_SECS);
  });

  it("while locked, even the correct password gets 429", async () => {
    const user = await createUser();
    const ip = freshIp();
    await failTimes(10, user.email, ip);

    expect((await login(user.email, DEFAULT_PASSWORD, ip)).status).toBe(429);
  });

  it("two mistakes and then the right password signs in (200)", async () => {
    const user = await createUser();
    const ip = freshIp();
    await failTimes(2, user.email, ip);

    expect((await login(user.email, DEFAULT_PASSWORD, ip)).status).toBe(200);
  });

  it("counts the identifier lower-cased: mixed case shares one count", async () => {
    const user = await createUser();
    const ip = freshIp();
    await failTimes(5, user.email.toUpperCase(), ip);
    await failTimes(5, user.email, ip);

    expect((await login(` ${user.email.toUpperCase()} `, DEFAULT_PASSWORD, ip)).status).toBe(429);
  });

  it("an account's e-mail and username share one count", async () => {
    const user = await createUser();
    const username = `c2_user_${user.id.slice(0, 8)}`;
    await prisma.user.update({ where: { id: user.id }, data: { username } });
    const ip = freshIp();
    await failTimes(5, user.email, ip);
    await failTimes(5, username.toUpperCase(), ip);

    expect((await login(user.email, DEFAULT_PASSWORD, ip)).status).toBe(429);
    expect((await login(username, DEFAULT_PASSWORD, ip)).status).toBe(429);
  });

  it("a disabled account gets no alert e-mail", async () => {
    const user = await createUser({ isActive: false });
    await failTimes(10, user.email, freshIp());

    await new Promise((r) => setTimeout(r, 300));
    expect(await prisma.sentEmail.count({ where: { toEmail: user.email } })).toBe(0);
  });

  it("an unknown identifier answers exactly like a known one: same statuses, bodies and timing class", async () => {
    const known = await createUser();
    // the real cost (fixtures hash cheaply), so both identifiers pay the same per checked attempt
    await prisma.user.update({ where: { id: known.id }, data: { password: await bcrypt.hash(DEFAULT_PASSWORD, 12) } });
    const unknown = "nobody-here@example.test";
    const ip = freshIp();

    const answers = async (identifier: string) => {
      const out: { status: number; body: string; ms: number }[] = [];
      for (let i = 0; i < 11; i++) {
        const t0 = performance.now();
        const res = await login(identifier, "wrong-password", ip);
        // request_id differs per request and retry_after per second: neither says anything about the account
        const body = JSON.stringify(await json(res))
          .replace(/"request_id":"[^"]*"/, '"request_id":"x"')
          .replace(/"retry_after":\d+/, '"retry_after":"n"');
        out.push({ status: res.status, body, ms: performance.now() - t0 });
      }
      return out;
    };
    const a = await answers(known.email);
    const b = await answers(unknown);

    expect(a.map((x) => x.status)).toEqual([...Array(10).fill(401), 429]);
    expect(b.map((x) => x.status)).toEqual(a.map((x) => x.status));
    expect(b.map((x) => x.body)).toEqual(a.map((x) => x.body));
    // timing class: a checked attempt costs one full password hash for both; a locked one costs none
    const median = (xs: number[]) => [...xs].sort((p, q) => p - q)[Math.floor(xs.length / 2)];
    const knownMs = median(a.slice(1, 10).map((x) => x.ms));
    const unknownMs = median(b.slice(1, 10).map((x) => x.ms));
    expect(unknownMs / knownMs).toBeGreaterThan(0.5);
    expect(unknownMs / knownMs).toBeLessThan(2);
    expect(a[10].ms).toBeLessThan(knownMs / 2);
    expect(b[10].ms).toBeLessThan(unknownMs / 2);
  }, 60_000);

  it("the owner gets one alert e-mail per lock window, not one per attempt", async () => {
    const user = await createUser();
    const ip = freshIp();
    await failTimes(10, user.email, ip);
    for (let i = 0; i < 5; i++) expect((await login(user.email, "wrong-password", ip)).status).toBe(429);

    const alerts = () => prisma.sentEmail.count({ where: { toEmail: user.email, subject: { contains: "failed sign-in" } } });
    await vi.waitFor(async () => expect(await alerts()).toBe(1));
    // nothing more arrives later
    await new Promise((r) => setTimeout(r, 300));
    expect(await alerts()).toBe(1);
  });

  it("a password reset ends the lock", async () => {
    const user = await createUser();
    const ip = freshIp();
    await failTimes(10, user.email, ip);
    expect((await login(user.email, DEFAULT_PASSWORD, ip)).status).toBe(429);

    const issued = await issueEmailCode(user.id, "reset_password", 15);
    if (!issued.ok) throw new Error("no reset code issued");
    const reset = await api("POST", "auth/reset-password", { body: { email: user.email, code: issued.code, password: "New-password-2" } });
    expect(reset.status).toBe(200);

    expect((await login(user.email, "New-password-2", ip)).status).toBe(200);
  });

  it("20 parallel wrong passwords for one identifier: exactly 10 are checked (401), 10 get 429", async () => {
    const user = await createUser();
    const ip = freshIp();

    const results = await Promise.all(Array.from({ length: 20 }, () => login(user.email, "wrong-password", ip)));

    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 401)).toHaveLength(10);
    expect(statuses.filter((s) => s === 429)).toHaveLength(10);
    expect((await login(user.email, DEFAULT_PASSWORD, ip)).status).toBe(429);
  });

  it("20 parallel sign-ins, half with the right password: never more than 10 wrong ones are checked", async () => {
    const user = await createUser();
    const ip = freshIp();
    await failTimes(5, user.email, ip);

    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => login(user.email, i % 2 ? DEFAULT_PASSWORD : "wrong-password", ip))
    );

    // 5 failures were left before the lock: at most 5 of the 10 wrong ones may be checked
    const checkedWrong = results.filter((r, i) => i % 2 === 0 && r.status === 401).length;
    expect(checkedWrong).toBeLessThanOrEqual(5);
    expect(results.some((r) => r.status === 200)).toBe(true);
  });
});

describe("C2: the lock-out when the limiter table cannot be used", () => {
  /** A real database failure for the limiter: its table is renamed for the length of `fn`. */
  async function withoutLimiterTable(fn: () => Promise<void>) {
    // the failure is expected: keep the app's and Prisma's error logs (Prisma prints through console.log)
    // out of the test output, so a real error elsewhere in the run stands out
    const muted = (["error", "log"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    await prisma.$executeRaw`ALTER TABLE rate_limits RENAME TO rate_limits_c2_off`;
    try {
      await fn();
    } finally {
      await prisma.$executeRaw`ALTER TABLE rate_limits_c2_off RENAME TO rate_limits`;
      for (const m of muted) m.mockRestore();
    }
  }

  it("fails closed for an account with 10 failures in the window: even the right password gets 429", async () => {
    const user = await createUser();
    const ip = freshIp();
    await withoutLimiterTable(async () => {
      await failTimes(10, user.email, ip);

      const res = await login(user.email, DEFAULT_PASSWORD, ip);

      expect(res.status).toBe(429);
      expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    });
  });

  it("everyone else still signs in: an account below the limit gets 200, an unknown identifier keeps its 401", async () => {
    const user = await createUser();
    const ip = freshIp();
    await withoutLimiterTable(async () => {
      await failTimes(2, user.email, ip);
      expect((await login(user.email, DEFAULT_PASSWORD, ip)).status).toBe(200);
      await failTimes(11, "nobody-at-all@example.test", ip);
    });
  }, 60_000);
});

describe("C2: limits by IP and by user on sign-in, sign-up and refresh", () => {
  it("sign-in: 60 attempts per 15 minutes per IP, even in parallel", async () => {
    const ip = freshIp();
    // an empty body is refused (400) before any password check, so this counts only the IP limit
    const results = await Promise.all(
      Array.from({ length: 70 }, () => api("POST", "auth/login", { body: {}, headers: { "x-forwarded-for": ip } }))
    );

    expect(results.filter((r) => r.status === 429)).toHaveLength(10);
    expect(results.find((r) => r.status === 429)?.headers.get("retry-after")).toBeTruthy();
    expect((await login("someone@example.test", "x", freshIp())).status).toBe(401);
  });

  it("sign-up: 10 per hour per IP", async () => {
    const ip = freshIp();
    // an empty body is refused (400) after the limit is counted
    for (let i = 0; i < 10; i++) expect((await api("POST", "auth/register", { body: {}, headers: { "x-forwarded-for": ip } })).status).toBe(400);

    const res = await api("POST", "auth/register", { body: {}, headers: { "x-forwarded-for": ip } });

    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("refresh: 300 per 15 minutes per IP", async () => {
    const ip = freshIp();
    const results = await Promise.all(
      Array.from({ length: 310 }, () => api("POST", "auth/refresh", { body: { refresh_token: "not-a-token" }, headers: { "x-forwarded-for": ip } }))
    );

    expect(results.filter((r) => r.status === 401)).toHaveLength(300);
    expect(results.filter((r) => r.status === 429)).toHaveLength(10);
  });

  it("refresh: 30 per 15 minutes per user, from any address", async () => {
    const user = await createUser();
    let { refreshToken } = await tokensFor(user);
    for (let i = 0; i < 30; i++) {
      const res = await api("POST", "auth/refresh", { body: { refresh_token: refreshToken }, headers: { "x-forwarded-for": freshIp() } });
      expect(res.status).toBe(200);
      refreshToken = (await json<{ refresh_token: string }>(res)).refresh_token;
    }

    const res = await api("POST", "auth/refresh", { body: { refresh_token: refreshToken }, headers: { "x-forwarded-for": freshIp() } });

    expect(res.status).toBe(429);
    // another user is not affected
    const other = await tokensFor(await createUser());
    expect((await api("POST", "auth/refresh", { body: { refresh_token: other.refreshToken } })).status).toBe(200);
  });
});
