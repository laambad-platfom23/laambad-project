import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { api, json } from "./harness/api";
import { createUser, DEFAULT_PASSWORD } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

// Google is an outside service: the signed state is accepted and the code exchange returns the profile the
// test chose, without a network call
const googleProfile = vi.hoisted(() => ({ current: { email: "", name: "", picture: null as string | null } }));
vi.mock("@/server/google", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/server/google")>();
  return {
    ...real,
    readLoginState: () => ({ next: null }),
    exchangeLoginCode: async () => googleProfile.current,
  };
});

// e-mail is an outside service: every message is kept here instead of sent
const mails = vi.hoisted(() => [] as { to: string; subject: string; text: string }[]);
vi.mock("@/server/email", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/server/email")>();
  return {
    ...real,
    sendEmail: async (mail: { to: string; subject: string; text: string }) => {
      mails.push(mail);
      return { ok: true };
    },
  };
});

// WhatsApp is an outside service: Twilio is "ready" and every send is kept here, without a network call
const whatsappSends = vi.hoisted(() => [] as { to: string; variables: Record<string, string> }[]);
vi.mock("@/server/twilio", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/server/twilio")>();
  return {
    ...real,
    twilioTemplateReady: () => true,
    sendWhatsappTemplate: async (opts: { to: string; variables: Record<string, string> }) => {
      whatsappSends.push(opts);
      return `SM${String(whatsappSends.length).padStart(32, "0")}`;
    },
  };
});

beforeEach(() => {
  mails.length = 0;
  whatsappSends.length = 0;
});

/** "Continue with Google" as that e-mail, through the callback and the ticket trade: the new token pair */
async function signInWithGoogle(email: string) {
  googleProfile.current = { email, name: "Google Person", picture: null };
  const cb = await api("GET", "google/oauth/callback", { query: { code: "stub-code", state: "stub-state" } });
  expect(cb.status).toBe(302);
  const ticket = new URL(cb.headers.get("location")!).searchParams.get("ticket");
  expect(ticket).toBeTruthy();
  const res = await api("POST", "auth/google/finish", { body: { ticket } });
  expect(res.status).toBe(200);
  return json<{ access_token: string; refresh_token: string }>(res);
}

function passwordLogin(email: string) {
  return api("POST", "auth/login", { body: { email, password: DEFAULT_PASSWORD } });
}

function addPasskey(userId: string, name: string) {
  return prisma.userPasskey.create({
    data: { id: crypto.randomUUID(), userId, credentialId: `cred-${userId}`, publicKey: Buffer.from([1, 2, 3]), name },
  });
}

/** an account someone registered with this e-mail but never proved it */
async function unprovedAccount() {
  const user = await createUser();
  await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: null } });
  return user;
}

describe("B4: Google sign-in to an account whose e-mail was never proved takes it over cleanly", () => {
  it("the old password no longer works", async () => {
    const user = await unprovedAccount();

    await signInWithGoogle(user.email);

    expect((await passwordLogin(user.email)).status).toBe(401);
  });

  it("the earlier sessions and access tokens fail; the Google pair works", async () => {
    const user = await unprovedAccount();
    const before = await tokensFor(user);

    const google = await signInWithGoogle(user.email);

    expect((await api("GET", "v1/me", { token: before.accessToken })).status).toBe(401);
    expect((await api("POST", "auth/refresh", { body: { refresh_token: before.refreshToken } })).status).toBe(401);
    expect((await api("GET", "v1/me", { token: google.access_token })).status).toBe(200);
    expect((await api("POST", "auth/refresh", { body: { refresh_token: google.refresh_token } })).status).toBe(200);
  });

  it("the earlier passkeys are gone", async () => {
    const user = await unprovedAccount();
    await addPasskey(user.id, "Squatter's phone");

    const google = await signInWithGoogle(user.email);

    const res = await api("GET", "v1/me/passkeys", { token: google.access_token });
    expect(res.status).toBe(200);
    expect(JSON.stringify(await json(res))).not.toContain("Squatter's phone");
  });

  it("one audit event is written, without the password", async () => {
    const user = await unprovedAccount();

    await signInWithGoogle(user.email);

    // the admin list shows no metadata, so the stored row is read: the audit log has no other reader
    const rows = await prisma.auditLog.findMany({ where: { userId: user.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].path).toBe("auth/google/takeover");
    expect(rows[0].metadata).toEqual({ action: "google_takeover", passkeys_deleted: 0 });
  });

  it("the owner gets an e-mail saying how to set a password", async () => {
    const user = await unprovedAccount();

    await signInWithGoogle(user.email);

    const sent = mails.filter((m) => m.to === user.email);
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain("signed in with Google");
    expect(sent[0].text).toContain("Forgot password");
  });
});

describe("B4: after the takeover, codes no longer reach the earlier registrant's WhatsApp", () => {
  let phoneSeq = 0;
  /** an unproved account whose registrant proved their own WhatsApp number on it (codes go to e-mail and WhatsApp) */
  async function unprovedAccountWithWhatsapp() {
    const user = await unprovedAccount();
    phoneSeq += 1;
    const number = `25261${String(Date.now() % 100_000).padStart(5, "0")}${String(phoneSeq).padStart(2, "0")}`;
    const t = new Date();
    await prisma.user.update({
      where: { id: user.id },
      data: { whatsappPhone: number, whatsappVerifiedPhone: number, whatsappVerifiedAt: t, notifyChannel: "both" },
    });
    return { user, number };
  }

  it("a login code sent to that WhatsApp before the takeover no longer signs in", async () => {
    const { user, number } = await unprovedAccountWithWhatsapp();
    expect((await api("POST", "auth/login-code", { body: { email: user.email } })).status).toBe(200);
    const code = Object.values(whatsappSends.find((m) => m.to === number)?.variables ?? {}).find((v) => /^\d{6}$/.test(v));
    expect(code).toBeTruthy();

    await signInWithGoogle(user.email);

    const res = await api("POST", "auth/login-code/verify", { body: { email: user.email, code } });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it("new login and reset codes, and a WhatsApp sign-in by that number, send nothing to it", async () => {
    const { user, number } = await unprovedAccountWithWhatsapp();

    await signInWithGoogle(user.email);
    await api("POST", "auth/login-code", { body: { email: user.email } });
    await api("POST", "auth/forgot-password", { body: { email: user.email } });
    await api("POST", "auth/phone-code", { body: { phone: `+${number}` } });

    expect(whatsappSends.filter((m) => m.to === number)).toHaveLength(0);
  });
});

describe("B4: Google sign-in to an account with a proved e-mail changes nothing", () => {
  it("password, sessions, access tokens and passkeys keep working; no audit event, no e-mail", async () => {
    const user = await createUser(); // e-mail proved
    const before = await tokensFor(user);
    await addPasskey(user.id, "Owner's phone");

    const google = await signInWithGoogle(user.email);

    expect((await passwordLogin(user.email)).status).toBe(200);
    expect((await api("GET", "v1/me", { token: before.accessToken })).status).toBe(200);
    expect((await api("POST", "auth/refresh", { body: { refresh_token: before.refreshToken } })).status).toBe(200);
    const keys = await api("GET", "v1/me/passkeys", { token: google.access_token });
    expect(JSON.stringify(await json(keys))).toContain("Owner's phone");
    expect(await prisma.auditLog.count({ where: { userId: user.id } })).toBe(0);
    expect(mails.filter((m) => m.to === user.email)).toHaveLength(0);
  });
});
