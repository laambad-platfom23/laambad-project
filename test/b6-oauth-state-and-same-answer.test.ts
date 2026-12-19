import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./harness/api";
import { createUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

// Google is configured for this file only (test values: nothing reaches Google)
process.env.GOOGLE_CLIENT_ID = "b6-test-client.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET = "b6-test-client-secret";
process.env.GOOGLE_TOKEN_KEY = Buffer.alloc(32, 7).toString("base64");

// Google is an outside service: the code exchanges return what the test chose, without a network call.
// The state handling (signing, reading, the browser binding) is the real code.
const googleProfile = vi.hoisted(() => ({ current: { email: "", name: "", picture: null as string | null } }));
vi.mock("@/server/google", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/server/google")>();
  return {
    ...real,
    exchangeLoginCode: async () => googleProfile.current,
    exchangeCode: async () => ({
      refreshToken: "b6-refresh-token",
      scope: "openid email https://www.googleapis.com/auth/calendar.events",
      email: "meet@example.test",
    }),
  };
});

// e-mail is an outside service: each test says whether sending works; every attempt is kept here
const mail = vi.hoisted(() => ({ ok: true, sent: [] as string[] }));
vi.mock("@/server/email", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/server/email")>();
  return {
    ...real,
    sendEmail: async (m: { to: string }) => {
      mail.sent.push(m.to);
      return { ok: mail.ok };
    },
  };
});

beforeEach(() => {
  mail.ok = true;
  mail.sent.length = 0;
});

const COOKIE = "lb_google_oauth";

/** the nonce cookie a start answer set, with its attributes, or null */
function nonceCookie(res: Response) {
  const header = res.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE}=`));
  if (!header) return null;
  const [pair, ...attrs] = header.split(";").map((s) => s.trim());
  return { value: pair.slice(COOKIE.length + 1), attrs: attrs.map((a) => a.toLowerCase()), header };
}

function stateOf(googleUrl: string) {
  return new URL(googleUrl).searchParams.get("state")!;
}

/** "Continue with Google": the state in the Google URL and the cookie set on this browser */
async function startSignIn() {
  const res = await api("GET", "auth/google/start");
  expect(res.status).toBe(302);
  const cookie = nonceCookie(res);
  expect(cookie).not.toBeNull();
  return { state: stateOf(res.headers.get("location")!), cookie: cookie! };
}

/** "Connect Google" for Meet: the state in the Google URL and the cookie set on this browser */
async function startMeetConnect(token: string) {
  const res = await api("POST", "v1/google/connect", { token });
  expect(res.status).toBe(200);
  const cookie = nonceCookie(res);
  expect(cookie).not.toBeNull();
  const { url } = (await res.json()) as { url: string };
  return { state: stateOf(url), cookie: cookie! };
}

function callback(state: string, cookieValue?: string) {
  return api("GET", "google/oauth/callback", {
    query: { code: "stub-code", state },
    headers: cookieValue === undefined ? {} : { cookie: `${COOKIE}=${cookieValue}` },
  });
}

function location(res: Response) {
  return new URL(res.headers.get("location")!);
}

/** the callback answer clears the nonce cookie */
function expectCleared(res: Response) {
  const cookie = nonceCookie(res);
  expect(cookie).not.toBeNull();
  expect(cookie!.value).toBe("");
  expect(cookie!.attrs).toContain("path=/api/google/oauth/callback");
}

describe("B6: the Google OAuth state is tied to the browser that started the flow", () => {
  it("the start cookie is HttpOnly, Secure, SameSite=Lax, 10 minutes, only for the callback", async () => {
    const { cookie } = await startSignIn();

    expect(cookie.value.length).toBeGreaterThanOrEqual(32);
    expect(cookie.attrs).toEqual(expect.arrayContaining(["httponly", "secure", "samesite=lax", "max-age=600", "path=/api/google/oauth/callback"]));
  });

  it("sign-in: a valid state without the start cookie is refused", async () => {
    const user = await createUser();
    googleProfile.current = { email: user.email, name: "Google Person", picture: null };
    const { state } = await startSignIn();

    const res = await callback(state);

    expect(res.status).toBe(302);
    expect(location(res).pathname).toBe("/login");
    expect(location(res).searchParams.get("google")).toBe("failed");
    expect(location(res).searchParams.get("ticket")).toBeNull();
  });

  it("sign-in: a valid state with another browser's cookie is refused", async () => {
    const user = await createUser();
    googleProfile.current = { email: user.email, name: "Google Person", picture: null };
    const victim = await startSignIn();
    const attacker = await startSignIn();

    const res = await callback(attacker.state, victim.cookie.value);

    expect(location(res).pathname).toBe("/login");
    expect(location(res).searchParams.get("ticket")).toBeNull();
    expectCleared(res);
  });

  it("sign-in: with the matching cookie it works, and the cookie is cleared", async () => {
    const user = await createUser();
    googleProfile.current = { email: user.email, name: "Google Person", picture: null };
    const { state, cookie } = await startSignIn();

    const res = await callback(state, cookie.value);

    expect(location(res).pathname).toBe("/login/google");
    expect(location(res).searchParams.get("ticket")).toBeTruthy();
    expectCleared(res);
  });

  it("Meet: a valid state without the start cookie is refused; nothing is connected", async () => {
    const instructor = await createUser({ role: "instructor" });
    const { accessToken } = await tokensFor(instructor);
    const { state } = await startMeetConnect(accessToken);

    const res = await callback(state);

    expect(location(res).pathname).toBe("/dashboard/live-sessions");
    expect(location(res).searchParams.get("google")).toBe("failed");
    const status = await (await api("GET", "v1/google/status", { token: accessToken })).json();
    expect(status.connected).toBe(false);
  });

  it("Meet: a valid state with another browser's cookie is refused; nothing is connected", async () => {
    const instructor = await createUser({ role: "instructor" });
    const { accessToken } = await tokensFor(instructor);
    const attacker = await startMeetConnect(accessToken);
    const victim = await startSignIn();

    const res = await callback(attacker.state, victim.cookie.value);

    expect(location(res).searchParams.get("google")).toBe("failed");
    expectCleared(res);
    const status = await (await api("GET", "v1/google/status", { token: accessToken })).json();
    expect(status.connected).toBe(false);
  });

  it("Meet: with the matching cookie it connects, and the cookie is cleared", async () => {
    const instructor = await createUser({ role: "instructor" });
    const { accessToken } = await tokensFor(instructor);
    const { state, cookie } = await startMeetConnect(accessToken);

    const res = await callback(state, cookie.value);

    expect(location(res).searchParams.get("google")).toBe("connected");
    expectCleared(res);
    const status = await (await api("GET", "v1/google/status", { token: accessToken })).json();
    expect(status.connected).toBe(true);
  });
});

let ipSeq = 0;
/** each request from its own address, so the per-IP limits never decide a test */
function freshIp() {
  ipSeq += 1;
  return `198.51.${Math.floor(ipSeq / 250)}.${ipSeq % 250}`;
}
let emailSeq = 0;
function unknownEmail() {
  emailSeq += 1;
  return `b6-nobody-${emailSeq}-${Date.now()}@example.test`;
}

/** status and body; request_id differs per request and says nothing about the account */
async function answer(path: string, email: string) {
  const res = await api("POST", path, { body: { email }, headers: { "x-forwarded-for": freshIp() } });
  return { status: res.status, body: JSON.stringify(await res.json()).replace(/"request_id":"[^"]*"/, '"request_id":"x"') };
}

describe("C3 follow-up: login-code and forgot-password answer the same for every e-mail", () => {
  it("login-code inside the per-account wait: the same status and body for a known and an unknown e-mail", async () => {
    const known = await createUser();
    const unknown = unknownEmail();
    await answer("auth/login-code", known.email);
    await answer("auth/login-code", unknown);

    const second = { known: await answer("auth/login-code", known.email), unknown: await answer("auth/login-code", unknown) };

    expect(second.known.status).toBe(200);
    expect(second.known).toEqual(second.unknown);
    expect(mail.sent.filter((to) => to === known.email)).toHaveLength(1); // the wait is a silent no-send
  });

  for (const path of ["auth/login-code", "auth/forgot-password"] as const) {
    it(`${path} with the e-mail send failing: the same status and body for a known and an unknown e-mail; the failure is logged`, async () => {
      const known = await createUser();
      mail.ok = false;
      const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);

      const a = await answer(path, known.email);
      const b = await answer(path, unknownEmail());

      expect(mail.sent).toEqual([known.email]); // the send was tried, and failed
      expect(a.status).toBe(200);
      expect(a).toEqual(b);
      expect(logged.mock.calls.some((c) => String(c[0]).includes("could not be sent"))).toBe(true);
      logged.mockRestore();
    });
  }
});
