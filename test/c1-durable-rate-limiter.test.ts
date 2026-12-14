import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/server/rate-limit";
import { api, json } from "./harness/api";

const HOUR_SECS = 3600;
const CRON_SECRET = "c1-test-cron-secret";
process.env.CRON_SECRET = CRON_SECRET;
afterAll(() => {
  delete process.env.CRON_SECRET;
});

let emailSeq = 0;
/**
 * "Forgot password" allows 10 requests an hour per IP; an unknown address sends no e-mail. Each request names
 * its own address, so the C3 per-address limit never decides these tests: only the IP does.
 */
function forgot(ip: string) {
  emailSeq += 1;
  return api("POST", "auth/forgot-password", { body: { email: `nobody-${emailSeq}@example.com` }, headers: { "x-forwarded-for": ip } });
}

describe("C1: shared, durable rate limiter", () => {
  it("answers the request over the limit with 429 too_many_requests and Retry-After in seconds", async () => {
    const ip = "198.51.100.1";
    for (let i = 0; i < 10; i++) expect((await forgot(ip)).status).toBe(200);

    const res = await forgot(ip);

    expect(res.status).toBe(429);
    expect((await json<{ error: { code: string } }>(res)).error.code).toBe("too_many_requests");
    const retryAfter = Number(res.headers.get("retry-after"));
    expect(Number.isInteger(retryAfter)).toBe(true);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(HOUR_SECS);
  });

  it("holds across two server instances (two separate Prisma clients on one database)", async () => {
    const second = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });
    try {
      const key = "c1-two-instances:203.0.113.7";
      // one fixed moment, so the four hits can never straddle a window boundary
      const now = new Date();
      await rateLimit(key, 3, 3_600_000, { db: prisma, now });
      await rateLimit(key, 3, 3_600_000, { db: second, now });
      await rateLimit(key, 3, 3_600_000, { db: prisma, now });

      await expect(rateLimit(key, 3, 3_600_000, { db: second, now })).rejects.toMatchObject({ status: 429 });
    } finally {
      await second.$disconnect();
    }
  });

  it("stores no raw IP, e-mail or phone in the table", async () => {
    const values = ["203.0.113.99", "someone@example.com", "+252611234567"];
    for (const v of values) await rateLimit(`c1-raw:${v}`, 5, 3_600_000);

    const rows = await prisma.$queryRaw<{ key: string }[]>`SELECT key FROM rate_limits`;
    expect(rows.length).toBeGreaterThanOrEqual(values.length);
    for (const { key } of rows) {
      expect(key).toMatch(/^[0-9a-f]{64}$/);
      for (const v of values) expect(key).not.toContain(v);
    }
  });

  it("lets the request through and logs the error when the limiter's database fails", async () => {
    const broken = new PrismaClient({ datasourceUrl: "postgresql://nobody:nothing@127.0.0.1:1/none" });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      // limit 0: any counted hit would be refused
      await expect(rateLimit("c1-fail-open:203.0.113.5", 0, 3_600_000, { db: broken })).resolves.toBeUndefined();
      expect(logged).toHaveBeenCalledWith(expect.stringContaining("[rate-limit]"), expect.anything());
    } finally {
      logged.mockRestore();
      await broken.$disconnect();
    }
  });

  it("counts each client IP on its own (the first X-Forwarded-For value)", async () => {
    const ip = "198.51.100.2";
    for (let i = 0; i < 10; i++) expect((await forgot(`${ip}, 10.0.0.1`)).status).toBe(200);
    expect((await forgot(`${ip}, 10.0.0.2`)).status).toBe(429);

    expect((await forgot("198.51.100.3, 10.0.0.1")).status).toBe(200);
  });

  it("the daily cron deletes windows older than 2 days and keeps recent ones", async () => {
    const old = new Date(Date.now() - 3 * 24 * 3_600_000);
    await rateLimit("c1-old-window", 5, 3_600_000, { now: old });
    await rateLimit("c1-recent-window", 5, 3_600_000);
    const oldCount = await prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM rate_limits WHERE window_start < now() - interval '2 days'`;
    expect(oldCount[0].n).toBe(1);

    const res = await api("GET", "cron/reminders", { headers: { authorization: `Bearer ${CRON_SECRET}` } });

    expect(res.status).toBe(200);
    const after = await prisma.$queryRaw<{ old: number; recent: number }[]>`
      SELECT count(*) FILTER (WHERE window_start < now() - interval '2 days')::int AS old,
             count(*) FILTER (WHERE window_start >= now() - interval '2 days')::int AS recent
      FROM rate_limits`;
    expect(after[0].old).toBe(0);
    expect(after[0].recent).toBeGreaterThan(0);
  });
});
