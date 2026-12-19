import { NextRequest } from "next/server";
import { Err } from "@/lib/api/errors";
import { handleError } from "@/lib/api/response";
import { clientMeta, optionalAuth } from "@/lib/auth/request";
import { prisma } from "@/lib/db";
import * as campaigns from "@/server/services/campaigns";
import { NOT_V1, type RouteContext, type RouteHandler } from "@/server/routes/context";
import * as authRoutes from "@/server/routes/auth";
import * as coursesRoutes from "@/server/routes/courses";
import * as instructorsRoutes from "@/server/routes/instructors";
import * as earningsRoutes from "@/server/routes/earnings";
import * as notificationsRoutes from "@/server/routes/notifications";
import * as siteRoutes from "@/server/routes/site";
import * as communityRoutes from "@/server/routes/community";
import * as researchRoutes from "@/server/routes/research";
import * as learningRoutes from "@/server/routes/learning";
import * as programsRoutes from "@/server/routes/programs";
import * as booksRoutes from "@/server/routes/books";
import * as examPrepRoutes from "@/server/routes/exam-prep";
import * as liveSessionsRoutes from "@/server/routes/live-sessions";
import * as systemRoutes from "@/server/routes/system";
import * as usersRoutes from "@/server/routes/users";
import * as paymentsRoutes from "@/server/routes/payments";
import * as assessmentsRoutes from "@/server/routes/assessments";
import * as reportsRoutes from "@/server/routes/reports";
import * as mentorshipRoutes from "@/server/routes/mentorship";

/**
 * Every /api/* request comes here (src/app/api/[...path]/route.ts). The routes live in src/server/routes/,
 * one file per area; each file checks its routes in order and returns the first match.
 *
 * ORDER MATTERS: the first route that matches answers. The files are listed in the order of their first
 * route in the old single-file router, which was checked request-by-request to give every request the same
 * route as before. Inside a file, keep a specific path (e.g. "staff/exam-preps/pending-count") above the
 * general pattern it would also match ("staff/exam-preps/<id>").
 */
const ROUTES: RouteHandler[] = [
  authRoutes.handle,
  coursesRoutes.handle,
  instructorsRoutes.handle,
  earningsRoutes.handle,
  notificationsRoutes.handle,
  siteRoutes.handle,
  communityRoutes.handle,
  researchRoutes.handle,
  learningRoutes.handle,
  programsRoutes.handle,
  booksRoutes.handle,
  examPrepRoutes.handle,
  liveSessionsRoutes.handle,
  systemRoutes.handle,
  usersRoutes.handle,
  paymentsRoutes.handle,
  assessmentsRoutes.handle,
  reportsRoutes.handle,
  // A80: only /api/v1/mentorship/* and /api/v1/admin/mentorship*
  mentorshipRoutes.handle,
];

/**
 * A21 — Security & audit: every change made by staff (admin / instructor: POST, PUT, PATCH, DELETE on the
 * API) is written to audit_logs with who, what, the answer code, the IP and the device. Request bodies are
 * never stored (they can hold passwords). Chatty endpoints (presence, chat, notes, progress) are left out.
 * I1: what counts is what the route does, not its prefix: writes outside /api/v1 (the user-admin routes under
 * /api/users) are recorded too. Sign-in routes (/api/auth/...) are left out: login_events records them.
 */
const AUDIT_SKIP = /^(me\/presence|presence|track|auth\/|notifications|.*\/discussion|.*\/messages|.*\/notes|.*\/progress|.*\/heartbeat|lessons\/[^/]+\/(complete|watched))/;
export async function dispatch(req: NextRequest, pathParts: string[]) {
  const started = Date.now();
  const res = await dispatchInner(req, pathParts);
  const method = req.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const v1 = pathParts[0] === "v1";
    const rel = (v1 ? pathParts.slice(1) : pathParts).join("/");
    if (!AUDIT_SKIP.test(rel)) {
      try {
        const user = await optionalAuth(req).catch(() => null);
        // A82: every staff role is audited (admin, instructor, editor, staff)
        if (user && ["admin", "instructor", "editor", "staff"].includes(user.role)) {
          const meta = clientMeta(req);
          await prisma.auditLog.create({
            data: {
              id: crypto.randomUUID(),
              createdAt: new Date(),
              userId: user.user_id,
              roleSlug: user.role,
              method,
              path: (v1 ? `v1/${rel}` : rel).slice(0, 512),
              statusCode: BigInt(res.status),
              durationMs: BigInt(Date.now() - started),
              clientIp: meta.ip.slice(0, 128) || null,
              userAgent: meta.userAgent.slice(0, 512) || null,
              requestId: res.headers.get("x-request-id")?.slice(0, 64) ?? null,
            },
          });
        }
      } catch (e) {
        console.error("[audit] not saved:", (e as { code?: string })?.code ?? (e as Error)?.message);
      }
    }
  }
  return res;
}

async function dispatchInner(req: NextRequest, pathParts: string[]) {
  const requestId = crypto.randomUUID();
  try {
    const method = req.method.toUpperCase();
    const path = pathParts.join("/");
    const url = new URL(req.url);
    const meta = clientMeta(req);
    // A18: running discount campaigns (cached; at most one small query a minute) before any price is computed
    await campaigns.warmCampaigns();

    const ctx: RouteContext = { req, method, path, v1: path.startsWith("v1/") ? path.slice(3) : NOT_V1, url, meta };
    for (const handle of ROUTES) {
      const res = await handle(ctx);
      if (res) return res;
    }
    throw Err.notFound(`route not found: /api/${path}`);
  } catch (err) {
    return handleError(err, requestId);
  }
}
