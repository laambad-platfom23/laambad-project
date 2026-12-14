import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { api, json } from "./harness/api";
import { createUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

// WhatsApp is an outside service: Twilio is "ready" and every send succeeds, without a network call
const whatsappSends = vi.hoisted(() => [] as string[]);
vi.mock("@/server/twilio", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/server/twilio")>();
  return {
    ...real,
    twilioTemplateReady: () => true,
    sendWhatsappTemplate: async (opts: { to: string }) => {
      whatsappSends.push(opts.to);
      return `SM${String(whatsappSends.length).padStart(32, "0")}`;
    },
  };
});

let ipSeq = 0;
/** Each request comes from its own address, so the per-IP limits never decide a test: only the destination does. */
function freshIp() {
  ipSeq += 1;
  return `203.0.${Math.floor(ipSeq / 250)}.${ipSeq % 250}`;
}

let phoneSeq = 0;
/** A Somali mobile number no other test uses: "61" + 7 digits. */
function freshSomaliMobile() {
  phoneSeq += 1;
  return `61${String(Date.now() % 10_000).padStart(4, "0")}${String(phoneSeq).padStart(3, "0")}`;
}

let emailSeq = 0;
function freshEmail() {
  emailSeq += 1;
  return `c3-${emailSeq}-${Date.now()}@example.test`;
}

function register(phone: string) {
  return api("POST", "auth/register", {
    body: { name: "C3 Test", email: freshEmail(), password: "Test-password-1", phone, accept_terms: true },
    headers: { "x-forwarded-for": freshIp() },
  });
}

describe("C3: code sends limited per destination", () => {
  it("a 4th sign-up WhatsApp code to one phone within an hour is refused, whatever account asks", async () => {
    const local = freshSomaliMobile();
    const sent: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await register(local);
      expect(res.status).toBe(201);
      sent.push((await json<{ whatsapp_code_sent: boolean }>(res)).whatsapp_code_sent);
    }

    expect(sent).toEqual([true, true, true, false]);
    expect(whatsappSends.filter((to) => to === `252${local}`)).toHaveLength(3);
  });

  it("formatting variants of one number share one count", async () => {
    const local = freshSomaliMobile();
    const variants = [local, `+252 ${local.slice(0, 2)} ${local.slice(2)}`, `00252-${local}`, `0${local}`];
    const sent: boolean[] = [];
    for (const phone of variants) sent.push((await json<{ whatsapp_code_sent: boolean }>(await register(phone))).whatsapp_code_sent);

    expect(sent).toEqual([true, true, true, false]);
  });

  it("WhatsApp re-verify from Settings: the 4th code to one number is the C1 429 with Retry-After", async () => {
    const number = `252${freshSomaliMobile()}`;
    const statuses: number[] = [];
    let last: Response | undefined;
    for (let i = 0; i < 4; i++) {
      const user = await createUser();
      await prisma.user.update({ where: { id: user.id }, data: { whatsappPhone: number } });
      const { accessToken } = await tokensFor(user);
      last = await api("POST", "v1/me/whatsapp/verify/send", { token: accessToken, headers: { "x-forwarded-for": freshIp() } });
      statuses.push(last.status);
    }

    expect(statuses).toEqual([200, 200, 200, 429]);
    expect((await json<{ error: { code: string } }>(last!)).error.code).toBe("too_many_requests");
    const retryAfter = Number(last!.headers.get("retry-after"));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(3600);
  });

  it("phone-code sign-in: the 4th code to one proved number within an hour is refused", async () => {
    const number = `252${freshSomaliMobile()}`;
    const user = await createUser();
    await prisma.user.update({ where: { id: user.id }, data: { whatsappPhone: number } });
    await prisma.$executeRaw`UPDATE users SET whatsapp_verified_phone = ${number}, whatsapp_verified_at = now() WHERE id = ${user.id}::uuid`;

    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await api("POST", "auth/phone-code", { body: { phone: `+${number}` }, headers: { "x-forwarded-for": freshIp() } });
      statuses.push(res.status);
      if (res.status === 200) expect((await json<{ status: string }>(res)).status).toBe("code_sent");
      await clearPerAccountCodes(user.id);
    }

    expect(statuses).toEqual([200, 200, 200, 429]);
  });

  for (const path of ["auth/forgot-password", "auth/login-code"] as const) {
    it(`${path}: the 4th request for one e-mail is refused, and a known and an unknown e-mail get the same answers`, async () => {
      const known = await createUser();
      const unknown = freshEmail();

      const answers = async (email: string, userId?: string) => {
        const out: { status: number; body: string }[] = [];
        for (let i = 0; i < 4; i++) {
          const res = await api("POST", path, { body: { email }, headers: { "x-forwarded-for": freshIp() } });
          // request_id differs per request and retry_after per second: neither says anything about the account
          const body = JSON.stringify(await json(res))
            .replace(/"request_id":"[^"]*"/, '"request_id":"x"')
            .replace(/"retry_after":\d+/, '"retry_after":"n"');
          out.push({ status: res.status, body });
          if (userId) await clearPerAccountCodes(userId);
        }
        return out;
      };
      const a = await answers(known.email, known.id);
      const b = await answers(unknown);

      expect(a.map((x) => x.status)).toEqual([200, 200, 200, 429]);
      expect(b).toEqual(a);
    });
  }

  it("e-mails are counted trimmed and lower-cased", async () => {
    const email = freshEmail();
    const variants = [email, email.toUpperCase(), `  ${email}  `, `${email[0].toUpperCase()}${email.slice(1)}`];
    const statuses: number[] = [];
    for (const v of variants) {
      statuses.push((await api("POST", "auth/forgot-password", { body: { email: v }, headers: { "x-forwarded-for": freshIp() } })).status);
    }

    expect(statuses).toEqual([200, 200, 200, 429]);
  });

  for (const [path, label] of [
    ["v1/me/verify-email/send", "e-mail verification"],
    ["v1/me/whatsapp/skip/email-code", "the e-mail code instead of the WhatsApp check"],
  ] as const) {
    it(`${label}: the 4th code to one e-mail within an hour is refused, across accounts whose e-mails differ only in case`, async () => {
      const email = freshEmail();
      // two (old-site) accounts whose addresses differ only in case: one inbox
      const lower = await createUser({ email });
      const upper = await createUser({ email: email.toUpperCase() });
      await prisma.user.updateMany({ where: { id: { in: [lower.id, upper.id] } }, data: { emailVerifiedAt: null } });

      const statuses: number[] = [];
      for (const user of [lower, upper, lower, upper]) {
        const { accessToken } = await tokensFor(user);
        statuses.push((await api("POST", path, { token: accessToken, headers: { "x-forwarded-for": freshIp() } })).status);
        await clearPerAccountCodes(user.id);
      }

      expect(statuses).toEqual([200, 200, 200, 429]);
    });
  }

  describe("per day", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it("the 11th send to one destination in a day is refused; sends refused by the hourly limit do not use up the day", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      const email = freshEmail();
      const forgot = async () => (await api("POST", "auth/forgot-password", { body: { email }, headers: { "x-forwarded-for": freshIp() } })).status;
      // one UTC day far from the real clock, so no other test shares these windows: 3 + 3 + 3 + 1 sends in 4 hours
      const day = Date.UTC(2031, 2, 5);
      const statuses: number[][] = [];
      for (const [hour, tries] of [[1, 8], [2, 3], [3, 3], [4, 2]] as const) {
        vi.setSystemTime(day + hour * 3_600_000 + 60_000);
        const out: number[] = [];
        for (let i = 0; i < tries; i++) out.push(await forgot());
        statuses.push(out);
      }

      expect(statuses).toEqual([
        [200, 200, 200, 429, 429, 429, 429, 429],
        [200, 200, 200],
        [200, 200, 200],
        [200, 429],
      ]);
      // the next day starts again
      vi.setSystemTime(day + 24 * 3_600_000 + 60_000);
      expect(await forgot()).toBe(200);
    });
  });
});

/** The per-account limits (1 a minute, 3 an hour per purpose) are older than C3: clear them, so only C3 decides. */
async function clearPerAccountCodes(userId: string) {
  await prisma.$executeRaw`DELETE FROM email_codes WHERE user_id = ${userId}::uuid`;
}
