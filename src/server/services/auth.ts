import bcrypt from "bcryptjs";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { cancelUnsentCode, consumeCode, consumeEmailCode, emailVerifiedAt, issueEmailCode, markEmailVerified, setCodeChannel } from "@/server/email-codes";
import { deliverCode, sendWhatsappCheckCode } from "@/server/message-delivery";
import { twilioTemplateReady } from "@/server/twilio";
import { maskMobile } from "@/server/waafipay";
import { markWhatsappRequired, needsWhatsapp, normalizeWhatsappNumber, sendWhatsappVerification, skipWhatsappCheck, whatsappSignupOn } from "@/server/services/whatsapp";
import { confirmCodeMail, noticeMail, sendEmail, verifyEmailMail } from "@/server/email";
import { signAccess, signRefresh, parseRefresh, refreshTTLMs } from "@/lib/auth/jwt";
import { isLegacyScheme, verifyLegacy } from "@/server/legacy-password";
import { notify, siteUrl } from "@/server/notify";
import { attribute as affiliateAttribute } from "@/server/services/affiliates";
import { endSessions, LOCKED_TX, lockUser, signOutEverywhere } from "@/server/sessions";
import { beginLoginAttempt, endLoginLock } from "@/server/login-lockout";
import { rateLimit } from "@/server/rate-limit";
import { limitCodeSend } from "@/server/code-send-limits";
import type { Prisma } from "@prisma/client";

const BCRYPT_COST = 12;

function permissionKeys(
  role: { permissions: { permission: { key: string } }[] } | null | undefined
): string[] {
  return (role?.permissions || []).map((rp) => rp.permission.key);
}

async function findRoleBySlug(slug: string) {
  return prisma.role.findFirst({
    where: { slug, deletedAt: null },
    include: { permissions: { include: { permission: true } } },
  });
}

async function findUserWithRole(userId: string, db: Prisma.TransactionClient | typeof prisma = prisma) {
  return db.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: {
      role: { include: { permissions: { include: { permission: true } } } },
    },
  });
}

function deriveUsername(email: string) {
  const local = email.split("@")[0] || "user";
  const base =
    local
      .toLowerCase()
      .replace(/[^a-z0-9._]/g, "")
      .replace(/^[._]+|[._]+$/g, "") || "user";
  return base;
}

async function uniqueUsername(email: string) {
  let candidate = deriveUsername(email);
  for (let i = 0; i < 6; i++) {
    const exists = await prisma.user.findFirst({
      where: { username: candidate, deletedAt: null },
      select: { id: true },
    });
    if (!exists) return candidate;
    candidate = `${deriveUsername(email)}_${newId().slice(0, 6)}`;
  }
  return `${deriveUsername(email)}_${newId().slice(0, 8)}`;
}

/** A21: sign-in history (User reports, Security): never throws, never blocks a sign-in */
export async function recordLogin(e: { userId: string | null; email?: string | null; method: string; success: boolean; ip: string; userAgent: string }) {
  try {
    await prisma.loginEvent.create({
      data: {
        id: newId(),
        userId: e.userId,
        email: e.email ? e.email.toLowerCase().slice(0, 255) : null,
        method: e.method.slice(0, 16),
        success: e.success,
        ip: e.ip.slice(0, 64) || null,
        userAgent: e.userAgent.slice(0, 300) || null,
        createdAt: now(),
      },
    });
  } catch (err) {
    console.error("[auth] login event not saved:", (err as { code?: string })?.code ?? (err as Error)?.message);
  }
}

async function issueTokens(
  user: NonNullable<Awaited<ReturnType<typeof findUserWithRole>>>,
  ip: string,
  userAgent: string,
  /** A21: how the person signed in (not set for a token refresh) */
  method?: string,
  /** the transaction to create the session in, if any */
  db: Prisma.TransactionClient | typeof prisma = prisma
) {
  if (method) await recordLogin({ userId: user.id, email: user.email, method, success: true, ip, userAgent });
  const perms = permissionKeys(user.role);
  const access = await signAccess(user.id, user.role.slug, perms, user.tokenVersion);
  const jti = newId();
  const refresh = await signRefresh(user.id, jti);
  const t = now();
  await db.session.create({
    data: {
      id: newId(),
      userId: user.id,
      jti,
      ip: ip.slice(0, 255),
      userAgent: userAgent.slice(0, 512),
      expiresAt: new Date(Date.now() + refreshTTLMs()),
      createdAt: t,
      updatedAt: t,
    },
  });
  return {
    access_token: access.token,
    token: access.token,
    refresh_token: refresh.token,
    token_type: "Bearer",
    expires_in: access.expiresIn,
  };
}

export function toProfile(
  user: NonNullable<Awaited<ReturnType<typeof findUserWithRole>>>
) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    username: user.username || undefined,
    phone: user.phone || undefined,
    address: user.address || undefined,
    gender: user.gender || undefined,
    avatar_url: user.avatarUrl || undefined,
    role: user.role.slug,
    role_slug: user.role.slug,
    permissions: permissionKeys(user.role),
  };
}

export async function register(input: {
  name: string;
  email: string;
  username?: string;
  phone?: string;
  address?: string;
  gender?: string;
  password: string;
  accept_terms?: boolean;
  /** A25: the affiliate code remembered in the browser (cookie lb_ref) */
  ref_code?: string | null;
  ip: string;
  userAgent: string;
}) {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  if (!email) throw Err.invalidInput("invalid email");
  if (!name) throw Err.invalidInput();
  // A19: the Terms and the Privacy policy must be accepted to create an account
  if (input.accept_terms !== true) throw Err.invalidInput("please accept the Terms of Use and the Community Guidelines");
  if (input.password.trim().length < 8) throw Err.weakPassword();

  const taken = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    select: { id: true },
  });
  if (taken) throw Err.emailTaken();

  const role = await findRoleBySlug("user");
  if (!role) throw Err.notFound("role not found");

  let username = (input.username || "").trim();
  if (username) {
    const uTaken = await prisma.user.findFirst({
      where: { username, deletedAt: null },
      select: { id: true },
    });
    if (uTaken) throw Err.usernameTaken();
  } else {
    username = await uniqueUsername(email);
  }

  const hash = await bcrypt.hash(input.password, BCRYPT_COST);
  const t = now();
  const id = newId();
  await prisma.user.create({
    data: {
      id,
      name,
      email,
      username,
      phone: (input.phone || "").trim() || null,
      address: (input.address || "").trim() || null,
      gender: (input.gender || "").trim() || null,
      password: hash,
      roleId: role.id,
      isActive: true,
      termsAcceptedAt: t,
      createdAt: t,
      updatedAt: t,
    },
  });

  const full = await findUserWithRole(id);
  if (!full) throw Err.notFound("user not found");
  await affiliateAttribute(id, input.ref_code);
  // A18: welcome message in the bell (an admin can turn it off)
  notify({ userId: id, kind: "welcome", ref: `welcome:${id}`, title: "Welcome to Laambad 👋", body: "Browse the courses, enroll, and keep a daily streak. Your progress, certificates and notes are all here.", link: "/courses" });
  // first verification code; a failure here must not block the sign-up (the user can resend)
  await sendVerificationCode(id, input.ip).catch((e) => console.error("[auth] verification e-mail failed:", e?.code ?? e?.message));
  // A50: confirm the WhatsApp number first (the phone of the form) — a code goes there right away
  let whatsappCodeSent = false;
  if (whatsappSignupOn()) {
    await markWhatsappRequired(id);
    const wa = normalizeWhatsappNumber(input.phone);
    if (wa) {
      await prisma.user.update({ where: { id }, data: { whatsappPhone: wa, whatsappConsentAt: t, updatedAt: t } });
      whatsappCodeSent = await sendWhatsappVerification(id, input.ip)
        .then(() => true)
        .catch((e) => (console.error("[auth] whatsapp code failed:", e?.code ?? e?.message), false));
    }
  }
  return { ...(await issueTokens(full, input.ip, input.userAgent, "register")), whatsapp_code_sent: whatsappCodeSent };
}

/** C2: a bcrypt hash of a random string at the real cost, made once, for sign-ins that name no account. */
let dummyHashPromise: Promise<string> | null = null;
function dummyHash() {
  dummyHashPromise ??= bcrypt.hash(randomBytes(16).toString("hex"), BCRYPT_COST);
  return dummyHashPromise;
}

export async function login(input: {
  email: string;
  password: string;
  ip: string;
  userAgent: string;
}) {
  // WordPress users could sign in with their e-mail or their username: accept both.
  const identifier = input.email.trim();
  if (!identifier || typeof input.password !== "string") throw Err.invalidCredentials();
  const user = await prisma.user.findFirst({
    where: identifier.includes("@")
      ? { email: { equals: identifier, mode: "insensitive" }, deletedAt: null }
      : { username: { equals: identifier, mode: "insensitive" }, deletedAt: null },
  });
  // C2: counted before the password check, whether or not the account exists; 429 while locked
  const attempt = await beginLoginAttempt(identifier, user && { id: user.id, email: user.email, name: user.name, isActive: user.isActive });
  const failed = async (userId: string | null) => {
    await attempt.failed();
    await recordLogin({ userId, email: identifier.includes("@") ? identifier : null, method: "password", success: false, ip: input.ip, userAgent: input.userAgent });
    return Err.invalidCredentials();
  };
  if (!user) {
    // C2: the same work as a real check, so an unknown identifier answers no faster than a known one
    await bcrypt.compare(input.password, await dummyHash());
    throw await failed(null);
  }

  // G4: migrated accounts keep their WordPress hash in legacy_password_hash (users.password holds a
  // random placeholder). Verify that hash; on success, upgrade to bcrypt in the same request.
  const legacy = isLegacyScheme(user.passwordScheme) && !!user.legacyPasswordHash;
  let ok: boolean;
  if (legacy) {
    ok = verifyLegacy(input.password, user.passwordScheme, user.legacyPasswordHash);
    // C2: a WordPress hash checks fast: pay the full bcrypt cost too, so the answer is no faster than an unknown one
    await bcrypt.compare(input.password, await dummyHash());
  } else {
    ok = await bcrypt.compare(input.password, user.password);
  }
  if (!ok) throw await failed(user.id);
  await attempt.succeeded();

  const full = await findUserWithRole(user.id);
  if (!full || !full.isActive) {
    if (full && !full.isActive) throw Err.accountDisabled();
    throw Err.invalidCredentials();
  }

  if (legacy) {
    const hash = await bcrypt.hash(input.password, BCRYPT_COST);
    // Conditional update: if two logins race, only the first rewrites the row; both are valid logins.
    await prisma.$transaction(async (tx) => {
      await tx.user.updateMany({
        where: { id: user.id, passwordScheme: user.passwordScheme, legacyPasswordHash: user.legacyPasswordHash },
        data: {
          password: hash,
          passwordScheme: "bcrypt",
          legacyPasswordHash: null,
          mustResetPassword: false,
          updatedAt: now(),
        },
      });
    });
  }
  return issueTokens(full, input.ip, input.userAgent, "password");
}

/**
 * A2 passkey login: the caller (services/passkeys.ts) has already verified the WebAuthn assertion.
 * Same session/token issuing as a password login; disabled accounts are refused.
 */
export async function loginVerifiedUser(userId: string, ip: string, userAgent: string, method = "passkey") {
  const full = await findUserWithRole(userId);
  if (!full) throw Err.invalidCredentials();
  if (!full.isActive) throw Err.accountDisabled();
  return issueTokens(full, ip, userAgent, method);
}

export async function refresh(refreshToken: string, ip: string, userAgent: string) {
  let parsed: { userId: string; jti: string };
  try {
    parsed = await parseRefresh(refreshToken);
  } catch {
    throw Err.invalidToken();
  }
  const { userId, jti } = parsed;
  // C2: per user, counted once the token is known to be ours
  await rateLimit(`refresh:user:${userId}`, 30, 15 * 60_000);
  const outcome = await prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const t = now();
    // a deleted account has no sessions left, so check the account before anything else (after the lock,
    // so a deactivation that commits meanwhile is seen)
    const full = await findUserWithRole(userId, tx);
    if (!full) return { error: Err.refreshRevoked() };
    if (!full.isActive) return { error: Err.accountDisabled() };
    // B1: one conditional delete; only the call that removes a live row may issue new tokens
    const { count } = await tx.session.deleteMany({ where: { jti, userId, expiresAt: { gt: t } } });
    if (count === 1) {
      // rows of ended sessions are kept until their token has expired on its own: clear those now
      await tx.session.deleteMany({ where: { userId, createdAt: { lt: new Date(t.getTime() - refreshTTLMs()) } } });
      return { tokens: await issueTokens(full, ip, userAgent, undefined, tx) };
    }
    // the session was ended (sign-out, password or role change): refuse, nothing more
    if (await tx.session.count({ where: { jti, userId } })) return { reused: false };
    // a validly signed token with no row was already used: treat it as stolen and end every session
    await endSessions(tx, { userId });
    return { reused: true };
  }, LOCKED_TX);
  if ("error" in outcome) throw outcome.error;
  if ("tokens" in outcome) return outcome.tokens;
  if (outcome.reused) console.warn(`[auth] refresh token reuse for user ${userId}: all sessions revoked`);
  throw Err.refreshRevoked();
}

export async function logout(refreshToken: string) {
  try {
    const parsed = await parseRefresh(refreshToken);
    // B1: the row is kept as ended, so a later refresh with this token is refused without counting as reuse
    await endSessions(prisma, { jti: parsed.jti });
  } catch {
    throw Err.invalidToken();
  }
}

export async function me(userId: string) {
  const full = await findUserWithRole(userId);
  if (!full) throw Err.notFound("user not found");
  const [verifiedAt, whatsappRequired] = await Promise.all([emailVerifiedAt(userId), needsWhatsapp(userId)]);
  // A50 / A56: whatsapp_required = confirm a WhatsApp number before going on (students + instructors)
  return { ...toProfile(full), email_verified: !!verifiedAt, whatsapp_required: whatsappRequired };
}

export async function updateMe(
  userId: string,
  input: { name?: string; phone?: string; avatar_url?: string }
) {
  const data: { name?: string; phone?: string; avatarUrl?: string; updatedAt: Date } = {
    updatedAt: now(),
  };
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) throw Err.invalidInput();
    data.name = name;
  }
  if (input.phone !== undefined) data.phone = input.phone.trim();
  if (input.avatar_url !== undefined) data.avatarUrl = input.avatar_url.trim();
  await prisma.user.update({ where: { id: userId }, data });
  return me(userId);
}

/**
 * A25: change the password while signed in (Settings). The current password is checked (old-site
 * accounts too). B2: every earlier session ends; the response carries a fresh token pair for this device.
 */
export async function changePassword(
  userId: string,
  input: { current_password?: unknown; new_password?: unknown },
  meta: { ip: string; userAgent: string },
) {
  const current = String(input.current_password ?? "");
  const next = String(input.new_password ?? "");
  if (next.trim().length < 8) throw Err.weakPassword();
  if (next.length > 200) throw Err.invalidInput("password is too long");
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null, isActive: true },
    select: { id: true, password: true, passwordScheme: true, legacyPasswordHash: true },
  });
  if (!user) throw Err.notFound("user not found");
  const legacy = isLegacyScheme(user.passwordScheme) && !!user.legacyPasswordHash;
  const ok = current && (legacy ? verifyLegacy(current, user.passwordScheme, user.legacyPasswordHash) : await bcrypt.compare(current, user.password));
  if (!ok) throw new ApiError(400, "wrong_password", "Your current password is not correct. Signed up with Google? Use “Forgot password” to set one.");
  if (current === next) throw Err.invalidInput("the new password must be different");
  const hash = await bcrypt.hash(next, BCRYPT_COST);
  // B2/B3: every session and access token ends with the old password; this device gets a fresh pair (with
  // the new token version) so it stays signed in
  const tokens = await prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    await tx.user.update({
      where: { id: userId },
      data: { password: hash, passwordScheme: "bcrypt", legacyPasswordHash: null, mustResetPassword: false, updatedAt: now() },
    });
    await signOutEverywhere(tx, userId);
    const full = await findUserWithRole(userId, tx);
    if (!full) throw Err.notFound("user not found");
    return issueTokens(full, meta.ip, meta.userAgent, undefined, tx);
  }, LOCKED_TX);
  return { ok: true, ...tokens };
}

// ── Password reset + e-mail verification (A1) ──
const RESET_MINUTES = 30;
const VERIFY_MINUTES = 15;

/** Origins allowed in e-mailed links: never trust an arbitrary Host header (reset-link poisoning). */
const LINK_HOSTS = new Set(["localhost", "127.0.0.1", "laambad.online", "www.laambad.online", "app.laambad.online", "laambad.com", "www.laambad.com", "app.laambad.com"]);
function linkOrigin(requestOrigin?: string): string {
  const env = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (env) return env;
  try {
    if (requestOrigin) {
      const u = new URL(requestOrigin);
      if (LINK_HOSTS.has(u.hostname.toLowerCase())) return u.origin;
    }
  } catch {
    /* fall through */
  }
  return "https://laambad.online";
}

function codeLimitError(r: { reason: string; retryAfterSeconds: number }) {
  const wait = r.retryAfterSeconds >= 120 ? `${Math.ceil(r.retryAfterSeconds / 60)} minutes` : `${r.retryAfterSeconds} seconds`;
  return new ApiError(429, "too_many_codes", `Please wait ${wait} before requesting a new code.`);
}

/** A code that could not be sent: logged (no e-mail address, only the account id) and withdrawn (A51: the person
 *  can ask again at once). The public paths still answer as if it went out. */
async function codeNotSent(codeId: string, path: "forgot-password" | "login-code", userId: string) {
  console.error(`[auth] ${path}: the code could not be sent (user ${userId})`);
  await cancelUnsentCode(codeId);
}

/**
 * Always answers the same way, whether or not the e-mail exists (no account enumeration).
 * Only active, non-deleted accounts get a code.
 */
export async function forgotPassword(input: { email: string; ip: string; origin?: string }) {
  const email = String(input.email ?? "").trim().toLowerCase().slice(0, 255);
  const generic = { ok: true, message: "If an account exists for this e-mail, we sent a reset code to it (or to your WhatsApp, if you chose that)." };
  if (!email.includes("@")) return generic;
  // C3: counted before the account is looked up and never taken back, so the limit hides the account too
  await limitCodeSend("forgot-password", { email });
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" }, deletedAt: null, isActive: true },
    select: { id: true, name: true, email: true },
  });
  if (!user) return generic;
  const issued = await issueEmailCode(user.id, "reset_password", RESET_MINUTES, input.ip);
  if (!issued.ok) return generic; // silently: do not reveal that the account exists
  const link = `${linkOrigin(input.origin)}/forgot-password?email=${encodeURIComponent(user.email)}&code=${issued.code}`;
  // A48: WhatsApp when the person chose it and verified the number, else / also e-mail
  const sent = await deliverCode({ user, purpose: "reset_password", codeId: issued.id, code: issued.code, minutes: RESET_MINUTES, link });
  // C3 follow-up: a failed send is logged and answered like a success (an error would show the account exists)
  if (!sent.ok) await codeNotSent(issued.id, "forgot-password", user.id);
  return generic;
}

export async function resetPassword(input: { email: string; code: string; password: string }) {
  const email = String(input.email ?? "").trim().toLowerCase();
  const password = String(input.password ?? "");
  if (password.trim().length < 8) throw Err.weakPassword();
  if (password.length > 200) throw Err.invalidInput("password is too long");
  const invalid = () => new ApiError(400, "invalid_code", "The code is wrong or has expired. Request a new one.");
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" }, deletedAt: null, isActive: true },
    select: { id: true, email: true },
  });
  if (!user) throw invalid();
  const used = await consumeCode(user.id, "reset_password", input.code);
  if (!used) throw invalid();

  const hash = await bcrypt.hash(password, BCRYPT_COST);
  // sign out everywhere (B1: ended, not deleted, so an old token is refused without counting as reuse; B3:
  // access tokens too)
  await prisma.$transaction(async (tx) => {
    await lockUser(tx, user.id);
    await tx.user.update({
      where: { id: user.id },
      data: { password: hash, passwordScheme: "bcrypt", legacyPasswordHash: null, mustResetPassword: false, updatedAt: now() },
    });
    await signOutEverywhere(tx, user.id);
  }, LOCKED_TX);
  // C2: the new password works at once, even while the account was locked out
  await endLoginLock(user.email);
  // the code reached this inbox, so the address is real (A48: not when it went only to WhatsApp)
  if (used.channel !== "whatsapp") await markEmailVerified(user.id);
  return { ok: true };
}

// ── A46: sign in without a password — a 6-digit code by e-mail ──
const LOGIN_CODE_MINUTES = 10;

/** POST auth/login-code {email} — the same answer whether or not the account exists */
export async function requestLoginCode(input: { email: string; ip: string }) {
  const email = String(input.email ?? "").trim().toLowerCase().slice(0, 255);
  const generic = {
    ok: true,
    message: "If an account exists for this e-mail, we sent a sign-in code to it (or to your WhatsApp, if you chose that).",
    minutes: LOGIN_CODE_MINUTES,
  };
  if (!email.includes("@")) throw Err.invalidInput("enter your e-mail address");
  // C3: counted before the account is looked up and never taken back, so the limit hides the account too
  await limitCodeSend("login-code", { email });
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" }, deletedAt: null, isActive: true },
    select: { id: true, name: true, email: true },
  });
  if (!user) return generic;
  const issued = await issueEmailCode(user.id, "login", LOGIN_CODE_MINUTES, input.ip);
  // C3 follow-up: the per-account wait is a silent no-send (a "wait a minute" would show the account exists)
  if (!issued.ok) return generic;
  // A48: WhatsApp when the person chose it and verified the number, else / also e-mail
  const sent = await deliverCode({ user, purpose: "login", codeId: issued.id, code: issued.code, minutes: LOGIN_CODE_MINUTES });
  // C3 follow-up: a failed send is logged and answered like a success
  if (!sent.ok) await codeNotSent(issued.id, "login-code", user.id);
  return generic;
}

/** POST auth/login-code/verify {email, code} — signs in (the code reached the inbox, so the e-mail is confirmed) */
export async function loginWithCode(input: { email: string; code: string; ip: string; userAgent: string }) {
  const email = String(input.email ?? "").trim().toLowerCase();
  const invalid = () => new ApiError(400, "invalid_code", "The code is wrong or has expired. Request a new one.");
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" }, deletedAt: null },
    select: { id: true, isActive: true },
  });
  if (!user) throw invalid();
  const used = await consumeCode(user.id, "login", input.code);
  if (!used) {
    await recordLogin({ userId: user.id, email, method: "code", success: false, ip: input.ip, userAgent: input.userAgent });
    throw invalid();
  }
  if (!user.isActive) throw Err.accountDisabled();
  // A48: a code that went only to WhatsApp does not prove the e-mail
  if (used.channel !== "whatsapp") await markEmailVerified(user.id);
  return loginVerifiedUser(user.id, input.ip, input.userAgent, "code");
}

export async function sendVerificationCode(userId: string, ip?: string) {
  const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null }, select: { id: true, name: true, email: true } });
  if (!user) throw Err.notFound("user not found");
  if (await emailVerifiedAt(user.id)) return { ok: true, already_verified: true };
  // C3: 3 per hour / 10 per day to one address, whatever account asks
  const counted = await limitCodeSend("verify-email", { email: user.email });
  const issued = await issueEmailCode(user.id, "verify_email", VERIFY_MINUTES, ip);
  if (!issued.ok) {
    await counted.release();
    throw codeLimitError(issued);
  }
  const sent = await sendEmail(verifyEmailMail({ to: user.email, name: user.name, code: issued.code, minutes: VERIFY_MINUTES }));
  if (!sent.ok) {
    await counted.release();
    throw new ApiError(502, "email_failed", "We could not send the e-mail right now. Please try again in a moment.");
  }
  return { ok: true, already_verified: false };
}

export async function verifyEmail(userId: string, code: string) {
  if (await emailVerifiedAt(userId)) return { ok: true, email_verified: true };
  if (!(await consumeEmailCode(userId, "verify_email", code))) {
    throw new ApiError(400, "invalid_code", "The code is wrong or has expired. Request a new one.");
  }
  await markEmailVerified(userId);
  return { ok: true, email_verified: true };
}

// ───────────────────────── A68: confirm another way when the WhatsApp code does not arrive ─────────────────────────

const LATER_CODE_MINUTES = 10;

/** POST me/whatsapp/skip/email-code — a 6-digit code to the account e-mail (to go on without the WhatsApp code). */
export async function sendWhatsappLaterCode(userId: string, ip?: string) {
  const u = await prisma.user.findFirst({ where: { id: userId, deletedAt: null, isActive: true }, select: { name: true, email: true } });
  if (!u?.email) throw Err.invalidInput("this account has no e-mail address");
  // C3: 3 per hour / 10 per day to one address, whatever account asks
  const counted = await limitCodeSend("whatsapp-later", { email: u.email });
  const issued = await issueEmailCode(userId, "whatsapp_later", LATER_CODE_MINUTES, ip);
  if (!issued.ok) {
    await counted.release();
    const wait = issued.retryAfterSeconds >= 120 ? `${Math.ceil(issued.retryAfterSeconds / 60)} minutes` : `${issued.retryAfterSeconds} seconds`;
    throw new ApiError(429, "too_many_codes", `Please wait ${wait} before requesting a new code.`);
  }
  const sent = await sendEmail(confirmCodeMail({ to: u.email, name: u.name ?? "", code: issued.code, minutes: LATER_CODE_MINUTES }));
  if (!sent.ok) {
    await counted.release();
    await cancelUnsentCode(issued.id);
    throw new ApiError(502, "email_failed", "We could not send the e-mail. Try again in a minute.");
  }
  const [name, domain] = u.email.split("@");
  return { ok: true, minutes: LATER_CODE_MINUTES, email: `${name.slice(0, 2)}***@${domain}` };
}

/**
 * POST me/whatsapp/skip {method:"email", code} | {method:"password", password} — the person proved it is them,
 * so the WhatsApp check waits 24 hours (needsWhatsapp). The WhatsApp number is NOT marked as confirmed.
 */
export async function confirmWhatsappLater(userId: string, input: { method?: unknown; code?: unknown; password?: unknown }) {
  if (input.method === "email") {
    if (!(await consumeCode(userId, "whatsapp_later", String(input.code ?? "")))) {
      throw new ApiError(400, "invalid_code", "The code is wrong or has expired. Request a new one.");
    }
  } else if (input.method === "password") {
    const password = String(input.password ?? "");
    const user = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null, isActive: true },
      select: { password: true, passwordScheme: true, legacyPasswordHash: true },
    });
    if (!user) throw Err.notFound("user not found");
    const legacy = isLegacyScheme(user.passwordScheme) && !!user.legacyPasswordHash;
    const ok = !!password && (legacy ? verifyLegacy(password, user.passwordScheme, user.legacyPasswordHash) : await bcrypt.compare(password, user.password));
    if (!ok) throw new ApiError(400, "wrong_password", "The password is not correct. Signed up with Google? Use the e-mail code instead.");
  } else {
    throw Err.invalidInput("method must be email or password");
  }
  await skipWhatsappCheck(userId);
  return { ok: true };
}

/** Students must have a verified e-mail before buying or learning. Staff are exempt. */
export async function requireVerifiedEmail(user: { user_id: string; role?: string }) {
  if (user.role === "admin") return;
  // A50 / A56: first the WhatsApp number (students and instructors), then the e-mail (students)
  if (await needsWhatsapp(user.user_id, user.role)) {
    throw new ApiError(403, "whatsapp_not_verified", "Please confirm your WhatsApp number first.");
  }
  if (user.role === "instructor") return;
  if (await emailVerifiedAt(user.user_id)) return;
  throw new ApiError(403, "email_not_verified", "Please verify your e-mail address first.");
}

// ───────────────────────── A17: Continue with Google ─────────────────────────

const GOOGLE_TICKET_TTL_MS = 2 * 60_000;

/**
 * Google proved the person owns this (verified) e-mail address: sign in to the account with that e-mail,
 * or create a student account (e-mail already verified, random password — "Forgot password" sets one).
 * B4: an account whose e-mail was never proved is taken over cleanly first (takeOverUnprovedAccount).
 * Returns a single-use, 2-minute ticket; the browser trades it for tokens (POST auth/google/finish), so no
 * token ever appears in a URL.
 */
export async function googleTicket(profile: { email: string; name: string; picture: string | null }, ip: string) {
  const t = now();
  let user = await prisma.user.findFirst({
    where: { email: { equals: profile.email, mode: "insensitive" }, deletedAt: null },
    select: { id: true, email: true, isActive: true, emailVerifiedAt: true, avatarUrl: true },
  });
  let created = false;
  if (user) {
    if (!user.isActive) throw Err.accountDisabled();
    if (!user.emailVerifiedAt && (await takeOverUnprovedAccount(user.id, ip))) await sendTakeoverMail(user.email, profile.name);
    if (!user.avatarUrl && profile.picture) {
      await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: profile.picture.slice(0, 1024), updatedAt: t } });
    }
  } else {
    const role = await findRoleBySlug("user");
    if (!role) throw Err.notFound("role not found");
    const id = newId();
    await prisma.user.create({
      data: {
        id,
        name: (profile.name || profile.email.split("@")[0]).slice(0, 255),
        email: profile.email,
        username: await uniqueUsername(profile.email),
        password: await bcrypt.hash(randomBytes(24).toString("base64url"), BCRYPT_COST),
        roleId: role.id,
        isActive: true,
        avatarUrl: profile.picture ? profile.picture.slice(0, 1024) : null,
        emailVerifiedAt: t,
        // the Google button says "By continuing you agree to the Terms and the Privacy policy"
        termsAcceptedAt: t,
        createdAt: t,
        updatedAt: t,
      },
    });
    user = { id, email: profile.email, isActive: true, emailVerifiedAt: t, avatarUrl: profile.picture };
    notify({ userId: id, kind: "welcome", ref: `welcome:${id}`, title: "Welcome to Laambad 👋", body: "Browse the courses, enroll, and keep a daily streak. Your progress, certificates and notes are all here.", link: "/courses" });
    created = true;
  }
  // A50: Google students confirm a WhatsApp number before they go on (only students are ever stopped)
  await markWhatsappRequired(user.id);
  const secret = randomBytes(24).toString("base64url");
  const ticketId = newId();
  await prisma.webauthnChallenge.create({
    data: { id: ticketId, userId: user.id, purpose: "google", challenge: secret, expiresAt: new Date(t.getTime() + GOOGLE_TICKET_TTL_MS), createdAt: t },
  });
  console.info(`[auth] google ${created ? "sign-up" : "sign-in"} ip=${ip.slice(0, 64)}`);
  return { ticket: `${ticketId}.${secret}`, created };
}

/**
 * B4: Google proved this e-mail, but the account was registered by someone who never proved it, so that
 * person may not be the owner. The Google person takes the account over cleanly, in one transaction: a new
 * random password, every session and access token ended (B3), every passkey deleted, the registrant's
 * WhatsApp number removed and every unused login / reset code cancelled (so no code reaches their phone),
 * the e-mail proved, and an audit event (never the password). Returns false when the e-mail was proved
 * meanwhile (a parallel Google sign-in did it first).
 */
async function takeOverUnprovedAccount(userId: string, ip: string): Promise<boolean> {
  const hash = await bcrypt.hash(randomBytes(24).toString("base64url"), BCRYPT_COST);
  return prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const current = await tx.user.findUnique({ where: { id: userId }, select: { emailVerifiedAt: true } });
    if (!current || current.emailVerifiedAt) return false;
    const t = now();
    await tx.user.update({
      where: { id: userId },
      data: {
        password: hash,
        passwordScheme: "bcrypt",
        legacyPasswordHash: null,
        mustResetPassword: false,
        emailVerifiedAt: t,
        // codes go by e-mail only until the owner proves a WhatsApp number of their own
        whatsappPhone: null,
        whatsappVerifiedPhone: null,
        whatsappVerifiedAt: null,
        notifyChannel: "email",
        updatedAt: t,
      },
    });
    await signOutEverywhere(tx, userId);
    const passkeys = await tx.userPasskey.deleteMany({ where: { userId } });
    await tx.emailCode.updateMany({ where: { userId, consumedAt: null }, data: { consumedAt: t } });
    await tx.auditLog.create({
      data: {
        id: newId(),
        createdAt: t,
        userId,
        method: "GET",
        path: "auth/google/takeover",
        statusCode: BigInt(302),
        clientIp: ip.slice(0, 128) || null,
        metadata: { action: "google_takeover", passkeys_deleted: passkeys.count },
      },
    });
    return true;
  }, LOCKED_TX);
}

/**
 * B4: tell the owner what changed. The name is Google's, not the one the unproved registrant typed. A failed
 * send is logged; the sign-in goes on.
 */
async function sendTakeoverMail(email: string, googleName: string) {
  const sent = await sendEmail(
    noticeMail({
      to: email,
      name: googleName.slice(0, 100),
      subject: "You signed in to Laambad with Google",
      title: "You signed in with Google",
      lines: [
        "You signed in with Google; this e-mail address is now confirmed.",
        "For your safety, the earlier password, passkeys, WhatsApp number and sign-ins on other devices of this account no longer work.",
        "You can keep signing in with Google. If you want a password as well, set one with Forgot password on the sign-in page.",
      ],
      cta: { label: "Set a password", url: `${siteUrl()}/forgot-password?email=${encodeURIComponent(email)}` },
    }),
  ).catch((e) => {
    console.error("[auth] google takeover e-mail failed:", (e as { code?: string })?.code ?? (e as Error)?.message);
    return { ok: false };
  });
  if (!sent.ok) console.error("[auth] google takeover e-mail not sent");
}

/** POST auth/google/finish {ticket} — single use (consumed atomically), then the normal session tokens. */
export async function googleFinish(ticket: string, ip: string, userAgent: string, refCode?: string | null) {
  const [id, secret] = String(ticket ?? "").split(".");
  const bad = () => new ApiError(400, "google_ticket", "This Google sign-in link expired. Please try again.");
  if (!/^[0-9a-f-]{36}$/i.test(id ?? "") || !secret) throw bad();
  const row = await prisma.webauthnChallenge.findFirst({ where: { id, purpose: "google" } });
  const t = now();
  if (!row || !row.userId || row.consumedAt || row.expiresAt < t) throw bad();
  const a = Buffer.from(row.challenge);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw bad();
  const taken = await prisma.webauthnChallenge.updateMany({ where: { id: row.id, consumedAt: null }, data: { consumedAt: t } });
  if (taken.count !== 1) throw bad();
  // A25: a Google sign-up through an affiliate link (only new accounts are linked)
  await affiliateAttribute(row.userId, refCode);
  return loginVerifiedUser(row.userId, ip, userAgent, "google");
}

// ── A83: the mentorship registration pop-up — start from a WhatsApp number ──
const PHONE_CODE_MINUTES = 10;

/** accounts that use this number (digits, E.164); verified = the number was proved with a WhatsApp code */
async function accountsForNumber(n: string) {
  const somali = n.startsWith("252") && n.length === 12;
  const tail = n.slice(-9);
  try {
    return (await prisma.$queryRaw`
      SELECT id, (whatsapp_verified_phone IS NOT DISTINCT FROM ${n} AND whatsapp_phone IS NOT DISTINCT FROM ${n}) AS verified
        FROM users
       WHERE deleted_at IS NULL AND is_active
         AND (whatsapp_phone = ${n}
              OR (${somali} AND right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 9) = ${tail}
                  AND length(regexp_replace(coalesce(phone, ''), '\D', '', 'g')) BETWEEN 9 AND 14)
              OR (NOT ${somali} AND regexp_replace(coalesce(phone, ''), '\D', '', 'g') IN (${n}, ${"00" + n})))
       LIMIT 5`) as { id: string; verified: boolean }[];
  } catch {
    return [];
  }
}

/**
 * POST auth/phone-code {phone}:
 *  - "new": no account uses this number → the pop-up shows the full sign-up form;
 *  - "code_sent": one account proved this number → a 6-digit code went to that WhatsApp (sign in with it);
 *  - "sign_in": an account uses it but the number was never proved (or WhatsApp is down) → sign in with e-mail.
 * Only the proved number of an account can sign in by WhatsApp (a recycled number never opens an old account).
 */
export async function requestPhoneCode(input: { phone: string; ip: string }) {
  const n = normalizeWhatsappNumber(input.phone);
  if (!n) throw Err.invalidInput("enter your WhatsApp number (61 xxx xxxx, or +country code and number)");
  const rows = await accountsForNumber(n);
  if (!rows.length) return { status: "new" as const, whatsapp_phone: `+${n}`, whatsapp_check: whatsappSignupOn() };
  const proved = rows.filter((r) => r.verified);
  if (proved.length !== 1 || !twilioTemplateReady("loginCode")) return { status: "sign_in" as const };
  const userId = proved[0].id;
  // C3: 3 per hour / 10 per day to one number (this answer already says whether the number has an account)
  const counted = await limitCodeSend("phone-code", { phone: n });
  const issued = await issueEmailCode(userId, "login", PHONE_CODE_MINUTES, input.ip);
  if (!issued.ok) {
    await counted.release();
    throw codeLimitError(issued);
  }
  try {
    await sendWhatsappCheckCode(userId, n, issued.code, issued.id);
    await setCodeChannel(issued.id, "whatsapp");
  } catch (e) {
    console.error("[phone code]", (e as Error)?.message);
    await counted.release();
    await cancelUnsentCode(issued.id);
    return { status: "sign_in" as const };
  }
  return { status: "code_sent" as const, whatsapp_phone: maskMobile(n), minutes: PHONE_CODE_MINUTES };
}

/** POST auth/phone-code/verify {phone, code} — signs in the account that proved this number */
export async function loginWithPhoneCode(input: { phone: string; code: string; ip: string; userAgent: string }) {
  const invalid = () => new ApiError(400, "invalid_code", "The code is wrong or has expired. Request a new one.");
  const n = normalizeWhatsappNumber(input.phone);
  if (!n) throw invalid();
  const proved = (await accountsForNumber(n)).filter((r) => r.verified);
  if (proved.length !== 1) throw invalid();
  const userId = proved[0].id;
  const used = await consumeCode(userId, "login", input.code);
  if (!used) {
    await recordLogin({ userId, email: null, method: "whatsapp_code", success: false, ip: input.ip, userAgent: input.userAgent });
    throw invalid();
  }
  return loginVerifiedUser(userId, input.ip, input.userAgent, "whatsapp_code");
}
