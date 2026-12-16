import { describe, expect, it, vi } from "vitest";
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
    await prisma.userPasskey.create({
      data: { id: crypto.randomUUID(), userId: user.id, credentialId: `cred-${user.id}`, publicKey: Buffer.from([1, 2, 3]), name: "Squatter's phone" },
    });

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
    const stored = JSON.stringify(rows[0].metadata ?? {});
    const { password } = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { password: true } });
    expect(stored).not.toContain(password);
    expect(stored).not.toMatch(/password/i);
  });

  it("the owner gets an e-mail saying how to set a password", async () => {
    const user = await unprovedAccount();
    mails.length = 0;

    await signInWithGoogle(user.email);

    const sent = mails.filter((m) => m.to === user.email);
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain("signed in with Google");
    expect(sent[0].text).toContain("Forgot password");
  });
});

describe("B4: Google sign-in to an account with a proved e-mail changes nothing", () => {
  it("password, sessions, access tokens and passkeys keep working; no audit event, no e-mail", async () => {
    const user = await createUser(); // e-mail proved
    const before = await tokensFor(user);
    await prisma.userPasskey.create({
      data: { id: crypto.randomUUID(), userId: user.id, credentialId: `cred-${user.id}`, publicKey: Buffer.from([1, 2, 3]), name: "Owner's phone" },
    });
    mails.length = 0;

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
