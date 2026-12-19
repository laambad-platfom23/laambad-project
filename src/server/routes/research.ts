/**
 * Research papers and categories.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json, publicJson, noContent, paginated } from "@/lib/api/response";
import { requireAuth, requirePerm } from "@/lib/auth/request";
import * as research from "@/server/services/research";
import { parseBody } from "@/server/validation";
import { createPaperBody, paperStatusBody, updatePaperBody } from "@/server/validation/research";
import { type RouteContext, readJson, pageParams } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url } = ctx;
  // ── Public research / certificates / lesson QA / site settings ──
  if (path === "research" && method === "GET") {
    const { page, pageSize } = pageParams(url);
    const result = await research.publicResearch(page, pageSize);
    return publicJson({ data: result.data, total: result.total, page: result.page }, 300);
  }

  // research
  if (v1 === "research/categories" && method === "GET") {
    await requireAuth(req);
    return json(await research.listResearchCategories());
  }
  if (v1 === "research/categories" && method === "POST") {
    const user = await requireAuth(req);
    requirePerm(user, "research.moderate");
    const body = await readJson<{ name: string; slug?: string }>(req);
    return json(await research.createResearchCategory(body), 201);
  }
  if (v1.match(/^research\/categories\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    requirePerm(user, "research.moderate");
    const body = await readJson<{ name?: string; slug?: string }>(req);
    return json(await research.updateResearchCategory(v1.split("/")[2], body));
  }
  if (v1.match(/^research\/categories\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    requirePerm(user, "research.moderate");
    await research.deleteResearchCategory(v1.split("/")[2]);
    return noContent();
  }
  if (v1 === "research/papers" && method === "GET") {
    const user = await requireAuth(req);
    const { page, pageSize } = pageParams(url);
    const result = await research.listResearchPapers(user, page, pageSize);
    return paginated(result.data, result.total, result.page);
  }
  if (v1 === "research/papers" && method === "POST") {
    const user = await requireAuth(req);
    const body = parseBody(createPaperBody, await readJson(req));
    return json(await research.createResearchPaper(user, body), 201);
  }
  if (v1.match(/^research\/papers\/[^/]+\/submit$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await research.submitResearchPaper(user, v1.split("/")[2]));
  }
  if (v1.match(/^research\/papers\/[^/]+\/status$/) && method === "PATCH") {
    const user = await requireAuth(req);
    requirePerm(user, "research.moderate");
    const body = parseBody(paperStatusBody, await readJson(req));
    return json(await research.setResearchPaperStatus(v1.split("/")[2], body.status));
  }
  if (v1.match(/^research\/papers\/[^/]+\/reviews$/) && method === "POST") {
    const user = await requireAuth(req);
    requirePerm(user, "research.review");
    const body = await readJson<{ comment: string; rating?: number }>(req);
    return json(await research.addResearchReview(user, v1.split("/")[2], body), 201);
  }
  if (v1.match(/^research\/papers\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await research.getResearchPaper(user, v1.split("/")[2]));
  }
  if (v1.match(/^research\/papers\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    const body = parseBody(updatePaperBody, await readJson(req));
    return json(await research.updateResearchPaper(user, v1.split("/")[2], body));
  }
  return undefined;
}
