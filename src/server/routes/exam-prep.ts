/**
 * Exam Prep: catalogue, buying, attempts and the staff editor.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json, pricedJson, personalJson } from "@/lib/api/response";
import { requireAuth, optionalAuth } from "@/lib/auth/request";
import * as auth from "@/server/services/auth";
import * as examPrep from "@/server/services/exam-prep";
import * as examAi from "@/server/services/exam-ai";
import { type RouteContext, readJson } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1 } = ctx;
  // ── A20: Exam Prep catalogue (public; owned flags when signed in) ──
  if (path === "exam-preps" && method === "GET") {
    const user = await optionalAuth(req);
    return user ? personalJson(await examPrep.listPublic(user)) : pricedJson(await examPrep.listPublic(null), true);
  }
  if (path.match(/^exam-preps\/[^/]+$/) && method === "GET") {
    const user = await optionalAuth(req);
    const slug = decodeURIComponent(path.split("/")[1]);
    return user ? personalJson(await examPrep.getPublic(user, slug)) : pricedJson(await examPrep.getPublic(null, slug), true);
  }
  // A20: Exam Prep — students
  if (v1 === "me/exam-preps" && method === "GET") {
    const user = await requireAuth(req);
    return json(await examPrep.mine(user));
  }
  if (v1.match(/^exam-preps\/[^/]+\/buy$/) && method === "POST") {
    const user = await requireAuth(req);
    await auth.requireVerifiedEmail(user);
    return json(await examPrep.buy(user, v1.split("/")[1], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1.match(/^exam-preps\/[^/]+\/enroll$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await examPrep.enroll(user, v1.split("/")[1]));
  }
  if (v1.match(/^staff\/exam-preps\/[^/]+\/sections$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await examPrep.addSection(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}), 201);
  }
  // A24: the AI writes a section's questions from the book pages
  if (v1.match(/^staff\/exam-prep-sections\/[^/]+\/generate$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await examAi.generateSection(user, v1.split("/")[2]));
  }
  if (v1.match(/^staff\/exam-prep-sections\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    return json(await examPrep.updateSection(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1.match(/^staff\/exam-prep-sections\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await examPrep.deleteSection(user, v1.split("/")[2]));
  }
  if (v1.match(/^exam-preps\/[^/]+\/attempts$/) && method === "POST") {
    const user = await requireAuth(req);
    // A46: {section_id} = practise one unit; none = the whole exam
    const body = await readJson<{ section_id?: string }>(req).catch(() => null);
    return json(await examPrep.start(user, v1.split("/")[1], body ?? {}), 201);
  }
  if (v1.match(/^exam-prep-attempts\/[^/]+\/submit$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await examPrep.submit(user, v1.split("/")[1], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1.match(/^exam-prep-attempts\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await examPrep.review(user, v1.split("/")[1]));
  }
  // A20: Exam Prep — staff
  if (v1 === "staff/exam-preps" && method === "GET") {
    const user = await requireAuth(req);
    return json(await examPrep.staffList(user));
  }
  if (v1 === "staff/exam-preps/pending-count" && method === "GET") {
    const user = await requireAuth(req);
    return json(await examPrep.pendingCount(user));
  }
  if (v1 === "staff/exam-preps" && method === "POST") {
    const user = await requireAuth(req);
    return json(await examPrep.create(user, (await readJson<Record<string, unknown>>(req)) ?? {}), 201);
  }
  if (v1 === "staff/exam-prep-payments" && method === "GET") {
    const user = await requireAuth(req);
    return json(await examPrep.pendingPayments(user));
  }
  if (v1.match(/^staff\/exam-prep-payments\/[^/]+$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await examPrep.settlePayment(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1.match(/^staff\/exam-preps\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await examPrep.staffGet(user, v1.split("/")[2]));
  }
  if (v1.match(/^staff\/exam-preps\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    return json(await examPrep.update(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1.match(/^staff\/exam-preps\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await examPrep.remove(user, v1.split("/")[2]));
  }
  if (v1.match(/^staff\/exam-preps\/[^/]+\/status$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await examPrep.setStatus(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1.match(/^staff\/exam-preps\/[^/]+\/questions$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await examPrep.addQuestion(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}), 201);
  }
  if (v1.match(/^staff\/exam-prep-questions\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    return json(await examPrep.updateQuestion(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1.match(/^staff\/exam-prep-questions\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await examPrep.deleteQuestion(user, v1.split("/")[2]));
  }
  return undefined;
}
