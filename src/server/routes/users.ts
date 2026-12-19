/**
 * User administration, the dashboard overview, navigation counts and presence.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json, paginated } from "@/lib/api/response";
import { Err } from "@/lib/api/errors";
import { requireAuth, requirePerm } from "@/lib/auth/request";
import * as dashboard from "@/server/services/dashboard";
import * as userAdmin from "@/server/services/user-admin";
import * as instructor from "@/server/services/instructor";
import * as presence from "@/server/services/presence";
import * as studentNav from "@/server/services/student-nav";
import { type RouteContext, readJson, pageParams } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url } = ctx;
  // ── Users (under /api/users) ──
  if (path === "users" && method === "GET") {
    const user = await requireAuth(req);
    requirePerm(user, "users.read");
    const { page, pageSize } = pageParams(url);
    const result = await userAdmin.listUsers(page, pageSize, {
      q: url.searchParams.get("q") ?? undefined,
      role: url.searchParams.get("role") ?? undefined,
    });
    return paginated(result.data, result.total, result.page);
  }
  if (path.match(/^users\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    requirePerm(user, "users.read");
    return json(await userAdmin.getUser(path.split("/")[1]));
  }
  if (path.match(/^users\/[^/]+\/role$/) && method === "PATCH") {
    const user = await requireAuth(req);
    requirePerm(user, "users.write");
    const body = await readJson<{ role: string; role_slug?: string }>(req);
    return json(
      await userAdmin.updateUserRole({ actor: user, method, path, meta: ctx.meta }, path.split("/")[1], body.role_slug || body.role)
    );
  }
  if (path.match(/^users\/[^/]+\/active$/) && method === "PATCH") {
    const user = await requireAuth(req);
    requirePerm(user, "users.write");
    const body = await readJson<{ active?: boolean; is_active?: boolean }>(req);
    return json(
      await userAdmin.setUserActive(
        { actor: user, method, path, meta: ctx.meta },
        path.split("/")[1],
        body.active ?? body.is_active ?? true
      )
    );
  }

  // A44: the admin deletes a user for good (personal details erased; payments / orders kept)
  if (path.match(/^users\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    if (user.role !== "admin") throw Err.forbidden();
    return json(await userAdmin.deleteUser({ actor: user, method, path, meta: ctx.meta }, path.split("/")[1]));
  }
  if (path.match(/^users\/[^/]+\/password$/) && method === "PATCH") {
    const user = await requireAuth(req);
    requirePerm(user, "users.write");
    const body = await readJson<{ password?: string }>(req);
    return json(await userAdmin.setUserPassword({ actor: user, method, path, meta: ctx.meta }, path.split("/")[1], body.password));
  }

  // dashboard
  if (v1 === "dashboard" && method === "GET") {
    const user = await requireAuth(req);
    return json(await dashboard.overview(user.user_id, url.searchParams.get("course_slug")));
  }
  if (v1 === "dashboard/institute-stats" && method === "GET") {
    const user = await requireAuth(req);
    return json(await dashboard.instituteStats(user));
  }

  // ── A17: streak report, leaderboard, course contents schedule (study plan) ──
  // student sidebar: which "my" tabs to show (diplomas / books / learning paths)
  if (v1 === "me/nav" && method === "GET") {
    const user = await requireAuth(req);
    return json(await studentNav.myNav(user));
  }

  // ── Phase 2 (batch 6): the instructor's students and quiz attempts (admins: every course) ──
  // A68: one student's lessons, quizzes, assignments and activity in one of my courses
  if (v1.startsWith("staff/students/") && v1.split("/").length === 3 && method === "GET") {
    const user = await requireAuth(req);
    return json(await instructor.staffStudentDetail(user, v1.split("/")[2]));
  }
  if (v1 === "staff/students" && method === "GET") {
    const user = await requireAuth(req);
    const { page, pageSize } = pageParams(url);
    return json(
      await instructor.staffStudents(user, {
        course: url.searchParams.get("course"),
        q: url.searchParams.get("q"),
        page,
        pageSize: url.searchParams.get("page_size") ? pageSize : 12,
      })
    );
  }

  // ── A15: "active now" — every open signed-in page checks in about once a minute ──
  if (v1 === "me/presence" && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ place?: string }>(req).catch(() => ({}) as { place?: string });
    return json(await presence.heartbeat(user, body?.place));
  }
  return undefined;
}
