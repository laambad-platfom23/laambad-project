import { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { issueEmailCode } from "@/server/email-codes";
import { api, json } from "./harness/api";
import { createUser, type TestUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

// WhatsApp is an outside service: Twilio is "ready", every send succeeds, and the test can read the code sent
const whatsappSends = vi.hoisted(() => [] as { to: string; code: string }[]);
vi.mock("@/server/twilio", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/server/twilio")>();
  return {
    ...real,
    twilioTemplateReady: () => true,
    sendWhatsappTemplate: async (opts: { to: string; variables: Record<string, string> }) => {
      whatsappSends.push({ to: opts.to, code: opts.variables["1"] });
      return `SM${String(whatsappSends.length).padStart(32, "0")}`;
    },
  };
});

let ipSeq = 0;
/** Each request comes from its own address, so the per-IP limits never decide a test. */
function freshIp() {
  ipSeq += 1;
  return `203.0.${Math.floor(ipSeq / 250)}.${ipSeq % 250}`;
}

let phoneSeq = 0;
/** A Somali mobile number no other test in this file uses: "61" + 7 digits, and its E.164 digits. */
function freshNumber() {
  phoneSeq += 1;
  const local = `61${String(process.pid % 10_000).padStart(4, "0")}${String(phoneSeq).padStart(3, "0")}`;
  return { local, e164: `252${local}` };
}

async function call(user: TestUser, method: string, path: string, body?: unknown) {
  const { accessToken } = await tokensFor(user);
  return api(method, path, { token: accessToken, body, headers: { "x-forwarded-for": freshIp() } });
}

/** Account that saved `e164` as its WhatsApp number and confirmed it with a code. */
async function confirmedOwner(e164: string) {
  const user = await createUser();
  await prisma.user.update({ where: { id: user.id }, data: { whatsappPhone: e164, whatsappConsentAt: new Date() } });
  await prisma.$executeRaw`UPDATE users SET whatsapp_verified_phone = ${e164}, whatsapp_verified_at = now() WHERE id = ${user.id}::uuid`;
  return user;
}

async function errorCode(res: Response) {
  return (await json<{ error: { code: string } }>(res)).error.code;
}

describe("C3c: a confirmed WhatsApp number belongs to one account", () => {
  it("another account cannot save a number already confirmed elsewhere, whatever its format (409)", async () => {
    const n = freshNumber();
    await confirmedOwner(n.e164);
    const other = await createUser();

    for (const typed of [n.local, `+252 ${n.local.slice(0, 2)} ${n.local.slice(2)}`, `0${n.local}`]) {
      const res = await call(other, "PUT", "v1/me/whatsapp", { consent: true, whatsapp_phone: typed });
      expect(res.status).toBe(409);
      expect(await errorCode(res)).toBe("whatsapp_number_taken");
    }
  });

  it("no code goes to a number confirmed elsewhere, even when it is already saved on the account (409)", async () => {
    const n = freshNumber();
    await confirmedOwner(n.e164);
    // saved before C3c, or typed at sign-up: the number is on the account but not confirmed
    const other = await createUser();
    await prisma.user.update({ where: { id: other.id }, data: { whatsappPhone: n.e164, whatsappConsentAt: new Date() } });
    const before = whatsappSends.length;

    const res = await call(other, "POST", "v1/me/whatsapp/verify/send");

    expect(res.status).toBe(409);
    expect(await errorCode(res)).toBe("whatsapp_number_taken");
    expect(whatsappSends.length).toBe(before);
  });

  it("sign-up with a number confirmed elsewhere creates the account but sends no code", async () => {
    const n = freshNumber();
    await confirmedOwner(n.e164);
    const before = whatsappSends.length;

    const res = await api("POST", "auth/register", {
      body: { name: "C3c Test", email: `c3c-${n.local}@example.test`, password: "Test-password-1", phone: n.local, accept_terms: true },
      headers: { "x-forwarded-for": freshIp() },
    });

    expect(res.status).toBe(201);
    expect((await json<{ whatsapp_code_sent: boolean }>(res)).whatsapp_code_sent).toBe(false);
    expect(whatsappSends.length).toBe(before);
  });

  it("the owner can still get a code for its own confirmed number", async () => {
    const n = freshNumber();
    const owner = await confirmedOwner(n.e164);

    expect((await call(owner, "POST", "v1/me/whatsapp/verify/send")).status).toBe(200);
  });

  /** Account with `e164` saved (not confirmed) that asked for a code while the number was free; returns the code. */
  async function waitingWithCode(e164: string) {
    const user = await createUser();
    await prisma.user.update({ where: { id: user.id }, data: { whatsappPhone: e164, whatsappConsentAt: new Date() } });
    expect((await call(user, "POST", "v1/me/whatsapp/verify/send")).status).toBe(200);
    const sent = whatsappSends.at(-1)!;
    expect(sent.to).toBe(e164);
    return { user, code: sent.code };
  }

  it("a code asked for while the number was free cannot confirm it once another account has (409)", async () => {
    const n = freshNumber();
    const first = await waitingWithCode(n.e164);
    const second = await waitingWithCode(n.e164);
    expect((await call(first.user, "POST", "v1/me/whatsapp/verify", { code: first.code })).status).toBe(200);

    const res = await call(second.user, "POST", "v1/me/whatsapp/verify", { code: second.code });

    expect(res.status).toBe(409);
    expect(await errorCode(res)).toBe("whatsapp_number_taken");
  });

  it("accounts confirming one number at the same moment: exactly one succeeds", async () => {
    const n = freshNumber();
    // codes issued directly: five sends to one number would pass the C3 limit of 3 an hour
    const waiting: { id: string; code: string; token: string }[] = [];
    for (let i = 0; i < 5; i++) {
      const user = await createUser();
      await prisma.user.update({ where: { id: user.id }, data: { whatsappPhone: n.e164, whatsappConsentAt: new Date() } });
      const issued = await issueEmailCode(user.id, "verify_whatsapp", 10);
      if (!issued.ok) throw new Error("no code issued");
      waiting.push({ id: user.id, code: issued.code, token: (await tokensFor(user)).accessToken });
    }

    // A second connection holds the five rows locked, so every request passes its checks and then waits at
    // the write; once all five wait, the rows are let go together. Without a lock on the number, all would win.
    const holder = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
    let requests: Promise<Response[]> | undefined;
    try {
      await holder.$transaction(
        async (tx) => {
          const ids = waiting.map((w) => w.id);
          await tx.$queryRaw`SELECT id FROM users WHERE id = ANY(${ids}::uuid[]) FOR UPDATE`;
          requests = Promise.all(
            waiting.map((w) => api("POST", "v1/me/whatsapp/verify", { token: w.token, body: { code: w.code }, headers: { "x-forwarded-for": freshIp() } })),
          );
          await vi.waitFor(
            async () => {
              const r = await prisma.$queryRaw<{ n: number }[]>`
                SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
              expect(r[0].n).toBeGreaterThanOrEqual(waiting.length);
            },
            { timeout: 15_000, interval: 50 },
          );
        },
        { timeout: 30_000 },
      );
      const statuses = (await requests!).map((r) => r.status).sort();

      expect(statuses).toEqual([200, 409, 409, 409, 409]);
    } finally {
      await requests?.catch(() => undefined);
      await holder.$disconnect();
    }
  }, 60_000);

  for (const [label, release] of [
    ["changes number", (id: string) => prisma.user.update({ where: { id }, data: { whatsappPhone: `252${freshNumber().local}` } })],
    ["is disabled", (id: string) => prisma.user.update({ where: { id }, data: { isActive: false } })],
    ["is deleted", (id: string) => prisma.user.update({ where: { id }, data: { deletedAt: new Date() } })],
  ] as const) {
    it(`the number is free again once its owner ${label}`, async () => {
      const n = freshNumber();
      const owner = await confirmedOwner(n.e164);
      const other = await createUser();
      await release(owner.id);

      expect((await call(other, "PUT", "v1/me/whatsapp", { consent: true, whatsapp_phone: n.local })).status).toBe(200);
      expect((await call(other, "POST", "v1/me/whatsapp/verify/send")).status).toBe(200);
      const res = await call(other, "POST", "v1/me/whatsapp/verify", { code: whatsappSends.at(-1)!.code });
      expect(res.status).toBe(200);
      expect((await json<{ number_verified: boolean }>(res)).number_verified).toBe(true);
    });
  }

  it("accounts that already shared a confirmed number are left alone: both stay confirmed and can turn reminders off and on", async () => {
    const n = freshNumber();
    const a = await confirmedOwner(n.e164);
    const b = await confirmedOwner(n.e164);

    for (const user of [a, b]) {
      expect((await call(user, "PUT", "v1/me/whatsapp", { consent: false })).status).toBe(200);
      const res = await call(user, "PUT", "v1/me/whatsapp", { consent: true, whatsapp_phone: n.local });
      expect(res.status).toBe(200);
      expect((await json<{ number_verified: boolean }>(res)).number_verified).toBe(true);
    }
  });
});
