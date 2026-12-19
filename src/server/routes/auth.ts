/**
 * Sign-up, sign-in (password, passkeys, Google), the signed-in account and e-mail verification.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { NextResponse } from "next/server";
import { json, noContent } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/request";
import * as auth from "@/server/services/auth";
import * as passkeys from "@/server/services/passkeys";
import * as googleOAuth from "@/server/google";
import { safeNextPath } from "@/lib/safe-redirect";
import { parseBody } from "@/server/validation";
import { forgotPasswordBody, loginBody, refreshTokenBody, registerBody, resetPasswordBody } from "@/server/validation/auth";
import { type RouteContext, readJson } from "./context";
import { rateLimit } from "@/server/rate-limit";
import { requireTurnstile } from "@/server/turnstile";

const FIFTEEN_MIN = 15 * 60_000;

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url, meta } = ctx;
  // ── Auth ──
  if (path === "auth/register" && method === "POST") {
    await rateLimit(`register:${meta.ip}`, 10, 3_600_000); // C2; C3 limits the codes it sends per phone / e-mail
    const body = parseBody(registerBody, await readJson(req));
    // C3: the bot check (skipped when the Turnstile keys are unset); also covers the A83 pop-up's sign-up
    await requireTurnstile(body.turnstile_token, meta.ip);
    const { turnstile_token: _token, ...fields } = body;
    return json(await auth.register({ ...fields, ...meta, ref_code: req.cookies.get("lb_ref")?.value ?? null }), 201);
  }
  if (path === "auth/login" && method === "POST") {
    // C2: generous per IP (many users share one carrier address); the per-identifier lock-out is in auth.login
    await rateLimit(`login:${meta.ip}`, 60, FIFTEEN_MIN);
    const body = parseBody(loginBody, await readJson(req));
    return json(await auth.login({ ...body, ...meta }));
  }
  if (path === "auth/refresh" && method === "POST") {
    await rateLimit(`refresh:${meta.ip}`, 300, FIFTEEN_MIN); // C2; 30 per user in auth.refresh
    const body = parseBody(refreshTokenBody, await readJson(req));
    return json(await auth.refresh(body.refresh_token ?? "", meta.ip, meta.userAgent));
  }
  if (path === "auth/logout" && method === "POST") {
    const body = parseBody(refreshTokenBody, await readJson(req));
    await auth.logout(body.refresh_token ?? "");
    return noContent();
  }
  // A46: sign in without a password — request a code by e-mail, then sign in with it
  if (path === "auth/login-code" && method === "POST") {
    await rateLimit(`login-code:${meta.ip}`, 15, 3_600_000);
    const body = await readJson<{ email?: string }>(req);
    return json(await auth.requestLoginCode({ email: body?.email ?? "", ip: meta.ip }));
  }
  if (path === "auth/login-code/verify" && method === "POST") {
    await rateLimit(`login-code-v:${meta.ip}`, 40, 3_600_000);
    const body = await readJson<{ email?: string; code?: string }>(req);
    return json(await auth.loginWithCode({ email: body?.email ?? "", code: body?.code ?? "", ip: meta.ip, userAgent: meta.userAgent }));
  }
  // A83: the mentorship pop-up starts from a WhatsApp number (new account / code to the proved number / e-mail sign-in)
  if (path === "auth/phone-code" && method === "POST") {
    await rateLimit(`phone-code:${meta.ip}`, 15, 3_600_000);
    const body = await readJson<{ phone?: string }>(req);
    return json(await auth.requestPhoneCode({ phone: String(body?.phone ?? "").slice(0, 40), ip: meta.ip }));
  }
  if (path === "auth/phone-code/verify" && method === "POST") {
    await rateLimit(`phone-code-v:${meta.ip}`, 40, 3_600_000);
    const body = await readJson<{ phone?: string; code?: string }>(req);
    return json(await auth.loginWithPhoneCode({ phone: String(body?.phone ?? "").slice(0, 40), code: String(body?.code ?? ""), ip: meta.ip, userAgent: meta.userAgent }));
  }
  // password reset by e-mail code (public; same answer whether or not the account exists)
  if (path === "auth/forgot-password" && method === "POST") {
    await rateLimit(`forgot:${meta.ip}`, 10, 3_600_000);
    const body = parseBody(forgotPasswordBody, await readJson(req));
    return json(await auth.forgotPassword({ email: body?.email ?? "", ip: meta.ip, origin: req.headers.get("origin") ?? undefined }));
  }
  if (path === "auth/reset-password" && method === "POST") {
    await rateLimit(`reset:${meta.ip}`, 20, 3_600_000);
    const body = parseBody(resetPasswordBody, await readJson(req));
    return json(await auth.resetPassword({ email: body?.email ?? "", code: body?.code ?? "", password: body?.password ?? "" }));
  }

  // ── A2: passkey sign-in (public; challenges are single-use and expire in 5 min) ──
  if (path === "auth/passkey/login-options" && method === "POST") {
    await rateLimit(`pk-opt:${meta.ip}`, 60, 3_600_000);
    return json(await passkeys.loginOptions(req.headers.get("origin")));
  }
  if (path === "auth/passkey/login" && method === "POST") {
    await rateLimit(`pk-login:${meta.ip}`, 30, 3_600_000);
    const body = await readJson<{ challenge_id?: string; response?: never }>(req);
    return json(await passkeys.loginVerify(req.headers.get("origin"), body ?? {}, meta));
  }

  // ── A17: Continue with Google (sign in / sign up) — same client + redirect URI as the Meet connection ──
  if (path === "auth/google/start" && method === "GET") {
    await rateLimit(`google:${meta.ip}`, 30, 3_600_000);
    const next = safeNextPath(url.searchParams.get("next"));
    try {
      // B6: the nonce cookie ties the state to this browser
      const nonce = googleOAuth.newOAuthNonce();
      return googleOAuth.setOAuthNonceCookie(NextResponse.redirect(googleOAuth.loginAuthUrl(next, nonce), 302), nonce);
    } catch {
      return Response.redirect(new URL("/login?google=unavailable", req.url), 302);
    }
  }
  if (path === "auth/google/finish" && method === "POST") {
    await rateLimit(`google-finish:${meta.ip}`, 30, 600_000);
    const body = await readJson<{ ticket?: string }>(req);
    return json(await auth.googleFinish(body?.ticket ?? "", meta.ip, meta.userAgent, req.cookies.get("lb_ref")?.value ?? null));
  }

  // me
  if (v1 === "me" && method === "GET") {
    const user = await requireAuth(req);
    return json(await auth.me(user.user_id));
  }
  if (v1 === "me/verify-email/send" && method === "POST") {
    const user = await requireAuth(req);
    return json(await auth.sendVerificationCode(user.user_id, meta.ip));
  }
  if (v1 === "me/verify-email" && method === "POST") {
    const user = await requireAuth(req);
    await rateLimit(`verify:${meta.ip}`, 30, 3_600_000);
    const body = await readJson<{ code?: string }>(req);
    return json(await auth.verifyEmail(user.user_id, body?.code ?? ""));
  }
  if (v1 === "me" && method === "PATCH") {
    const user = await requireAuth(req);
    const body = await readJson<{ name?: string; phone?: string; avatar_url?: string }>(req);
    return json(await auth.updateMe(user.user_id, body));
  }
  if (v1 === "me/passkeys" && method === "GET") {
    const user = await requireAuth(req);
    return json(await passkeys.listMine(user));
  }
  if (v1 === "me/passkeys/options" && method === "POST") {
    const user = await requireAuth(req);
    return json(await passkeys.registrationOptions(user, req.headers.get("origin")));
  }
  if (v1 === "me/passkeys" && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ challenge_id?: string; response?: never; name?: string }>(req);
    return json(await passkeys.registrationVerify(user, req.headers.get("origin"), body ?? {}), 201);
  }
  if (v1.match(/^me\/passkeys\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await passkeys.removeMine(user, v1.split("/")[2]));
  }
  if (v1 === "me/password" && method === "POST") {
    const user = await requireAuth(req);
    await rateLimit(`pw-change:${user.user_id}`, 10, 600_000);
    const body = await readJson<{ current_password?: string; new_password?: string }>(req);
    return json(await auth.changePassword(user.user_id, body ?? {}, meta));
  }
  return undefined;
}
