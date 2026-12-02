/**
 * Admin reports (filters + CSV).
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/request";
import * as reports from "@/server/services/reports";
import { type RouteContext } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, v1, url } = ctx;
  // ── A18: notification management (admin) ──
  // ── A21: reports (filters + CSV) ──
  if (v1 === "admin/reports-options" && method === "GET") {
    const user = await requireAuth(req);
    return json(await reports.options(user));
  }
  if (v1.match(/^admin\/reports\/[a-z]+$/) && method === "GET") {
    const user = await requireAuth(req);
    const r = await reports.run(user, v1.split("/")[2], url.searchParams);
    if (url.searchParams.get("format") === "csv") {
      return new Response(reports.toCsv(r), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="laambad-${r.name}-${r.filters.from}-to-${r.filters.to}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }
    return json(r);
  }
  return undefined;
}
