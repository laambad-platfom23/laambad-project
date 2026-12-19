/**
 * Live sessions (Google Meet) and the Google connection.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { json } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/request";
import * as auth from "@/server/services/auth";
import * as liveSessions from "@/server/services/live-sessions";
import * as googleOAuth from "@/server/google";
import { type RouteContext, readJson } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url, meta } = ctx;
  if (path === "google/oauth/callback" && method === "GET") {
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state") ?? "";
    // B6: the state counts only with the nonce cookie its start set in this browser; the cookie is used once
    const nonce = req.cookies.get(googleOAuth.OAUTH_NONCE_COOKIE)?.value ?? null;
    const redirect = (to: string) => googleOAuth.clearOAuthNonceCookie(NextResponse.redirect(new URL(to, req.url), 302));
    const login = googleOAuth.readLoginState(state, nonce);
    if (login) {
      try {
        if (!code) throw new Error(url.searchParams.get("error") ?? "no code");
        const profile = await googleOAuth.exchangeLoginCode(code);
        const { ticket } = await auth.googleTicket(profile, meta.ip);
        const q = new URLSearchParams({ ticket, ...(login.next ? { next: login.next } : {}) });
        return redirect(`/login/google?${q}`);
      } catch (e) {
        const why = e instanceof ApiError && e.code === "account_disabled" ? "disabled" : url.searchParams.get("error") === "access_denied" ? "cancelled" : "failed";
        console.error("[google] sign-in failed:", (e as Error)?.message);
        return redirect(`/login?google=${why}`);
      }
    }
    if (googleOAuth.isLoginState(state)) {
      // a sign-in state that expired or was started in another browser
      console.error("[google] sign-in refused: state expired or not started in this browser");
      return redirect("/login?google=failed");
    }
    let result = "connected";
    try {
      if (!code) throw new Error(url.searchParams.get("error") ?? "no code");
      await liveSessions.googleCallback(code, state, nonce);
    } catch (e) {
      console.error("[google] connect failed:", (e as Error)?.message);
      result = e instanceof ApiError && e.code === "google_no_calendar" ? "no_calendar" : "failed";
    }
    return redirect(`/dashboard/live-sessions?google=${result}`);
  }

  // ── A5: live sessions (Google Meet) ──
  if (v1 === "live-sessions" && method === "GET") {
    const user = await requireAuth(req);
    return json(await liveSessions.myUpcoming(user));
  }
  if (v1.match(/^courses\/[^/]+\/live-sessions$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await liveSessions.listForCourse(user, v1.split("/")[1]));
  }
  if (v1.match(/^courses\/[^/]+\/live-sessions$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await liveSessions.create(user, v1.split("/")[1], await readJson(req)), 201);
  }
  // A19: join (attendance), end, report
  if (v1.match(/^live-sessions\/[^/]+\/join$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await liveSessions.join(user, v1.split("/")[1]));
  }
  if (v1.match(/^live-sessions\/[^/]+\/end$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await liveSessions.end(user, v1.split("/")[1]));
  }
  if (v1.match(/^live-sessions\/[^/]+\/report$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await liveSessions.report(user, v1.split("/")[1]));
  }
  if (v1 === "staff/live-report" && method === "GET") {
    const user = await requireAuth(req);
    return json(await liveSessions.staffReport(user, { course: url.searchParams.get("course") }));
  }
  if (v1.match(/^live-sessions\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    return json(await liveSessions.update(user, v1.split("/")[1], await readJson(req)));
  }
  if (v1.match(/^live-sessions\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await liveSessions.cancel(user, v1.split("/")[1]));
  }
  if (v1 === "google/status" && method === "GET") {
    const user = await requireAuth(req);
    return json(await liveSessions.googleStatus(user));
  }
  if (v1 === "google/connect" && method === "POST") {
    const user = await requireAuth(req);
    // B6: the nonce cookie ties the state to this browser (the page then opens the URL in the same browser)
    const nonce = googleOAuth.newOAuthNonce();
    return googleOAuth.setOAuthNonceCookie(json(liveSessions.googleConnectUrl(user, nonce)), nonce);
  }
  if (v1 === "google/connection" && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await liveSessions.googleDisconnect(user));
  }
  return undefined;
}
