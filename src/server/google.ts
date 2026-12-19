/**
 * A5 — Google OAuth + Calendar (Meet links) for instructors, with plain fetch (no SDK).
 *
 * Env (server only):
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET  OAuth client (type "Web application") with the redirect URI
 *                                           <site>/api/google/oauth/callback
 *   GOOGLE_TOKEN_KEY                         32 random bytes (base64) to encrypt refresh tokens (AES-256-GCM)
 * Scope: calendar.events (create / update / delete the instructor's own events) + email.
 */
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { siteUrl } from "@/server/notify";

const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const SCOPES = ["openid", "email", CALENDAR_SCOPE];

/** Google's consent screen lets people untick Calendar: without it no Meet link can be created. */
export function grantsCalendar(scope: string | null | undefined) {
  return !scope || scope.split(/\s+/).includes(CALENDAR_SCOPE);
}

export function isGoogleConfigured() {
  return !!(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim() && process.env.GOOGLE_TOKEN_KEY?.trim());
}
function requireConfigured() {
  if (!isGoogleConfigured()) throw new ApiError(503, "google_not_configured", "Google Meet is not set up on the server yet.");
}
export function redirectUri() {
  return `${siteUrl()}/api/google/oauth/callback`;
}

function key() {
  const k = Buffer.from(process.env.GOOGLE_TOKEN_KEY!.trim(), "base64");
  if (k.length !== 32) throw new ApiError(500, "google_key", "GOOGLE_TOKEN_KEY must be 32 bytes (base64)");
  return k;
}
export function encrypt(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${enc.toString("base64url")}`;
}
export function decrypt(blob: string) {
  const [v, iv, tag, data] = blob.split(".");
  if (v !== "v1") throw new Error("bad token blob");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
}

// ── B6: the OAuth state is tied to the browser that started the flow ──
// The start answer puts a random nonce in an HttpOnly cookie that only the shared callback receives; the
// signed state carries its hash. The callback accepts a state only together with the matching cookie, so a
// state (or a whole callback URL) started in one browser cannot be finished in another. SameSite=Lax because
// Google's redirect back is a top-level cross-site GET.
export const OAUTH_NONCE_COOKIE = "lb_google_oauth";
const STATE_MS = 10 * 60_000;
const CALLBACK_PATH = "/api/google/oauth/callback";

function nonceHash(nonce: string) {
  return createHash("sha256").update(nonce).digest("base64url");
}
const cookieAttrs = { httpOnly: true, secure: true, sameSite: "lax" as const, path: CALLBACK_PATH };
/** Start an OAuth round trip: `build` gets a fresh nonce for the state; its answer carries the nonce cookie. */
export function withOAuthNonce(build: (nonce: string) => NextResponse) {
  const nonce = randomBytes(32).toString("base64url");
  const res = build(nonce);
  res.cookies.set(OAUTH_NONCE_COOKIE, nonce, { ...cookieAttrs, maxAge: STATE_MS / 1000 });
  return res;
}
export function clearOAuthNonceCookie(res: NextResponse) {
  res.cookies.set(OAUTH_NONCE_COOKIE, "", { ...cookieAttrs, maxAge: 0 });
  return res;
}

/** Signed, 10-minute state for the OAuth round trip; `h` is the hash of the browser's nonce (B6). */
function stateSecret() {
  return process.env.GOOGLE_CLIENT_SECRET!.trim() + (process.env.JWT_SECRET ?? "");
}
function signPayload(payload: Record<string, unknown>, nonce: string) {
  const body = Buffer.from(JSON.stringify({ ...payload, h: nonceHash(nonce), e: Date.now() + STATE_MS, n: randomBytes(8).toString("hex") })).toString("base64url");
  const sig = createHmac("sha256", stateSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}
/** the payload of a state we signed, or null (bad signature); expiry and nonce are not checked here */
function signedPayload(state: string): Record<string, unknown> | null {
  const [body, sig] = String(state).split(".");
  if (!body || !sig || !isGoogleConfigured()) return null;
  const want = Buffer.from(createHmac("sha256", stateSecret()).update(body).digest("base64url"));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return p && typeof p === "object" ? p : null;
  } catch {
    return null;
  }
}
/** an unexpired state whose nonce hash matches this browser's cookie, or null */
function boundPayload(state: string, nonce: string | null | undefined) {
  const p = signedPayload(state);
  if (!p || !(typeof p.e === "number" && p.e > Date.now())) return null;
  if (!nonce || typeof p.h !== "string") return null;
  const want = Buffer.from(nonceHash(nonce));
  const got = Buffer.from(p.h);
  return want.length === got.length && timingSafeEqual(want, got) ? p : null;
}

/** the instructor of a Meet state, or null (bad signature, expired, a login state, or not this browser's) */
export function readState(state: string, nonce: string | null | undefined): string | null {
  const p = boundPayload(state, nonce);
  return p && p.k === undefined && typeof p.u === "string" ? p.u : null;
}

export function authUrl(userId: string, nonce: string) {
  requireConfigured();
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state: signPayload({ u: userId }, nonce),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!.trim(), client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(), ...params }),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, string>;
  if (!res.ok) throw new ApiError(502, "google_token", `Google refused the request (${data.error ?? res.status})`);
  return data;
}

/** Exchange the callback code; returns the refresh token, scope and the Google e-mail. */
export async function exchangeCode(code: string) {
  requireConfigured();
  const t = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri() });
  let email: string | null = null;
  try {
    // the id_token comes straight from Google over TLS: only its e-mail claim is read
    const payload = JSON.parse(Buffer.from(String(t.id_token).split(".")[1], "base64url").toString("utf8"));
    email = typeof payload.email === "string" ? payload.email : null;
  } catch {
    email = null;
  }
  if (!t.refresh_token) throw new ApiError(400, "google_no_refresh", "Google did not grant offline access. Please try connecting again.");
  return { refreshToken: t.refresh_token, scope: t.scope ?? null, email };
}

export async function accessToken(refreshTokenEnc: string) {
  requireConfigured();
  const t = await tokenRequest({ refresh_token: decrypt(refreshTokenEnc), grant_type: "refresh_token" });
  return t.access_token;
}

export async function revokeToken(token: string) {
  try {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" });
  } catch {
    /* best effort */
  }
}

export async function revoke(refreshTokenEnc: string) {
  let token: string;
  try {
    token = decrypt(refreshTokenEnc);
  } catch {
    return;
  }
  await revokeToken(token);
}

type EventInput = { title: string; description?: string | null; startsAt: Date; durationMin: number };

/** Create a Calendar event with a Google Meet link in the instructor's primary calendar. */
export async function createMeetEvent(token: string, ev: EventInput) {
  const end = new Date(ev.startsAt.getTime() + ev.durationMin * 60_000);
  const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=none", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      summary: ev.title,
      description: ev.description ?? undefined,
      start: { dateTime: ev.startsAt.toISOString() },
      end: { dateTime: end.toISOString() },
      conferenceData: { createRequest: { requestId: randomBytes(12).toString("hex"), conferenceSolutionKey: { type: "hangoutsMeet" } } },
    }),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { id?: string; hangoutLink?: string; error?: { message?: string } };
  if (!res.ok || !data.id) throw new ApiError(502, "google_calendar", `Google Calendar: ${data.error?.message ?? res.status}`);
  return { eventId: data.id, meetUrl: data.hangoutLink ?? null };
}

export async function updateMeetEvent(token: string, eventId: string, ev: EventInput) {
  const end = new Date(ev.startsAt.getTime() + ev.durationMin * 60_000);
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=none`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ summary: ev.title, description: ev.description ?? undefined, start: { dateTime: ev.startsAt.toISOString() }, end: { dateTime: end.toISOString() } }),
    cache: "no-store",
  });
  if (!res.ok) throw new ApiError(502, "google_calendar", `Google Calendar update failed (${res.status})`);
}

export async function deleteMeetEvent(token: string, eventId: string) {
  await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=none`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}

// ───────────────────────── A17: "Continue with Google" (sign in / sign up) ─────────────────────────
// Same OAuth client and the same registered redirect URI as the Meet connection; the signed state says
// which flow it is ({k:"login"} — a Meet state carries {u: userId} instead, so neither can replace the other).
// Scopes: openid email profile only (non-sensitive: no "unverified app" screen).

/** the login state, or null (bad signature, expired, a Meet state, or not this browser's) */
export function readLoginState(state: string, nonce: string | null | undefined): { next: string | null } | null {
  const p = boundPayload(state, nonce);
  if (!p || p.k !== "login") return null;
  return { next: typeof p.next === "string" ? p.next : null };
}

/** a login state we signed, whatever its expiry or nonce: the callback sends a refused one back to /login */
export function isLoginState(state: string) {
  return signedPayload(state)?.k === "login";
}

export function loginAuthUrl(next: string | null, nonce: string) {
  if (!isGoogleConfigured()) throw new ApiError(503, "google_not_configured", "Google sign-in is not set up on the server yet.");
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    prompt: "select_account",
    state: signPayload({ k: "login", next: next ?? null }, nonce),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

/**
 * Exchange a sign-in code. The id_token comes straight from Google's token endpoint over TLS (authenticated
 * with our client secret), so its claims are trusted after checking audience, issuer, expiry and that
 * Google verified the e-mail address.
 */
export async function exchangeLoginCode(code: string) {
  const t = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri() });
  let p: Record<string, unknown>;
  try {
    p = JSON.parse(Buffer.from(String(t.id_token).split(".")[1], "base64url").toString("utf8"));
  } catch {
    throw new ApiError(502, "google_token", "Google did not return an identity");
  }
  if (p.aud !== process.env.GOOGLE_CLIENT_ID!.trim()) throw new ApiError(401, "google_token", "wrong audience");
  if (p.iss !== "https://accounts.google.com" && p.iss !== "accounts.google.com") throw new ApiError(401, "google_token", "wrong issuer");
  if (typeof p.exp !== "number" || p.exp * 1000 < Date.now() - 60_000) throw new ApiError(401, "google_token", "expired");
  const email = typeof p.email === "string" ? p.email.trim().toLowerCase() : "";
  if (!email || (p.email_verified !== true && p.email_verified !== "true")) {
    throw new ApiError(401, "google_unverified", "Your Google e-mail address is not verified.");
  }
  return {
    email,
    name: typeof p.name === "string" ? p.name.trim() : "",
    picture: typeof p.picture === "string" && /^https:\/\//.test(p.picture) ? p.picture : null,
  };
}
