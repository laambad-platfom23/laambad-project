/**
 * Books: catalogue, reading, reviews, buying and the staff editor.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { Err } from "@/lib/api/errors";
import { json, publicJson, pricedJson, personalJson } from "@/lib/api/response";
import { requireAuth, requireRole, requireAdminOr, requireTeacherOr, optionalAuth } from "@/lib/auth/request";
import * as auth from "@/server/services/auth";
import * as bundles from "@/server/services/bundles";
import * as learningPaths from "@/server/services/learning-paths";
import * as coupons from "@/server/services/coupons";
import * as books from "@/server/services/books";
import * as bookReading from "@/server/services/book-reading";
import * as aiStudy from "@/server/services/ai-study";
import { parseBody } from "@/server/validation";
import { manualPaymentBody, waafiPaymentBody } from "@/server/validation/payments";
import { type RouteContext, readJson } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url } = ctx;
  if (path === "books" && method === "GET") {
    const user = await optionalAuth(req);
    return user ? personalJson(await books.listBooks(user)) : pricedJson(await books.listBooks(null), true);
  }
  // ── A12: anyone reads the reviews of a published book ──
  if (path.match(/^books\/[^/]+\/reviews$/) && method === "GET") {
    return publicJson(await bookReading.publicReviews(path.split("/")[1], Number(url.searchParams.get("page") || 1)), 300);
  }
  if (path.match(/^books\/[^/]+$/) && method === "GET") {
    const user = await optionalAuth(req);
    const slug = decodeURIComponent(path.split("/")[1]);
    return user ? personalJson(await books.getBook(user, slug)) : pricedJson(await books.getBook(null, slug), true);
  }

  // ── Phase 2: the signed-in answer of the public books / diplomas / learning paths (never cached) ──
  if ((v1 === "books" || v1 === "bundles" || v1 === "learning-paths") && method === "GET") {
    const user = await requireAuth(req);
    if (v1 === "books") return personalJson(await books.listBooks(user));
    if (v1 === "bundles") return personalJson(await bundles.listBundles(user));
    return personalJson(await learningPaths.listPaths(user));
  }
  // ── A12: reading progress + bookmarks, reviews ──
  if (v1.match(/^books\/[^/]+\/progress$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await bookReading.getProgress(user, v1.split("/")[1]));
  }
  if (v1.match(/^books\/[^/]+\/progress$/) && method === "PUT") {
    const user = await requireAuth(req);
    return json(await bookReading.saveProgress(user, v1.split("/")[1], (await readJson(req)) ?? {}));
  }
  if (v1.match(/^books\/[^/]+\/reviews\/mine$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await bookReading.myReview(user, v1.split("/")[1]));
  }
  if (v1.match(/^books\/[^/]+\/reviews$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await bookReading.saveReview(user, v1.split("/")[1], (await readJson(req)) ?? {}), 201);
  }
  if (v1.match(/^book-reviews\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await bookReading.deleteReview(user, v1.split("/")[1]));
  }
  if (v1.match(/^books\/[^/]+\/coupon-preview$/) && method === "POST") {
    const user = await requireAuth(req);
    await coupons.limitPreview(user.user_id); // C5
    const body = await readJson<{ code?: string }>(req);
    return json(await books.previewCoupon(v1.split("/")[1], String(body?.code ?? ""), user.user_id));
  }
  // ── A40: "Ask AI" in the reader — explain the page / answer a question about it ──
  if (v1.match(/^books\/[^/]+\/ai$/) && method === "POST") {
    const user = await requireAuth(req);
    await auth.requireVerifiedEmail(user);
    const body = await readJson<{ page?: unknown; question?: unknown; image?: unknown }>(req);
    return json(await aiStudy.askBook(user, v1.split("/")[1], body ?? {}));
  }
  // ── A73: "Listen" with the AI voice — one piece of text as MP3 (Somali / English / Arabic) ──
  if (v1.match(/^books\/[^/]+\/tts$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ text?: unknown; gender?: unknown; rate?: unknown; lang?: unknown }>(req);
    const out = await aiStudy.readAloud(user, v1.split("/")[1], body ?? {});
    return new Response(out.audio, {
      headers: {
        "Content-Type": out.contentType,
        "Cache-Control": "private, no-store",
        "X-Tts-Lang": out.lang,
        "X-Tts-Voice": out.voice,
        // "0" = the reader sets the speed itself (the service could not)
        "X-Tts-Rate-Applied": out.rateApplied ? "1" : "0",
      },
    });
  }
  // ── A2: books ──
  if (v1 === "my-books" && method === "GET") {
    const user = await requireAuth(req);
    return json(await books.myBooks(user));
  }
  if (v1.match(/^books\/[^/]+\/file$/) && method === "GET") {
    const user = await requireAuth(req);
    await auth.requireVerifiedEmail(user);
    // A12: read in the app only (inline), in parts for pdf.js (HTTP Range)
    return await books.streamFile(user, v1.split("/")[1], req.headers.get("range"));
  }
  if (v1.match(/^books\/[^/]+\/pay\/waafi$/) && method === "POST") {
    const user = await requireAuth(req);
    await auth.requireVerifiedEmail(user);
    const body = parseBody(waafiPaymentBody, await readJson(req));
    return json(await books.payWithWaafi(user, v1.split("/")[1], body ?? {}));
  }
  if (v1.match(/^books\/[^/]+\/pay\/manual$/) && method === "POST") {
    const user = await requireAuth(req);
    await auth.requireVerifiedEmail(user);
    const body = parseBody(manualPaymentBody, await readJson(req));
    return json(await books.requestManual(user, v1.split("/")[1], body ?? {}), 201);
  }
  // A14: instructors add and edit their own books (the service checks who owns the book); admins review them
  if (v1 === "admin/books" && method === "GET") {
    const user = await requireAuth(req);
    requireTeacherOr(user, "catalog");
    return json(await books.staffBooks(user));
  }
  if (v1 === "admin/books/pending-count" && method === "GET") {
    const user = await requireAuth(req);
    requireAdminOr(user, "catalog");
    return json(await books.pendingBookCount());
  }
  if (v1 === "admin/books" && method === "POST") {
    const user = await requireAuth(req);
    requireTeacherOr(user, "catalog");
    return json(await books.createBook(user, await readJson(req)), 201);
  }
  if (v1.match(/^admin\/books\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    requireTeacherOr(user, "catalog");
    return json(await books.updateBook(user, v1.split("/")[2], await readJson(req)));
  }
  if (v1.match(/^admin\/books\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    requireTeacherOr(user, "catalog");
    return json(await books.deleteBook(user, v1.split("/")[2]));
  }
  if (v1.match(/^admin\/books\/[^/]+\/submit$/) && method === "POST") {
    const user = await requireAuth(req);
    requireTeacherOr(user, "catalog");
    return json(await books.submitBook(user, v1.split("/")[2]));
  }
  if (v1.match(/^admin\/books\/[^/]+\/review$/) && method === "POST") {
    const user = await requireAuth(req);
    requireAdminOr(user, "catalog");
    const body = await readJson<{ approve?: boolean; note?: string }>(req);
    return json(await books.reviewBook(user, v1.split("/")[2], body ?? {}));
  }
  if (v1.match(/^admin\/books\/[^/]+\/upload-ticket$/) && method === "POST") {
    const user = await requireAuth(req);
    requireTeacherOr(user, "catalog");
    return json(await books.uploadTicket(user, v1.split("/")[2]));
  }
  if (v1.match(/^admin\/books\/[^/]+\/file$/) && method === "POST") {
    const user = await requireAuth(req);
    requireTeacherOr(user, "catalog");
    const id = v1.split("/")[2];
    if ((req.headers.get("content-type") || "").includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw Err.invalidInput("file required");
      return json(await books.uploadServerFile(user, id, file));
    }
    return json(await books.attachBlobFile(user, id, await readJson(req)));
  }
  if (v1 === "admin/book-orders" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await books.adminOrders(url.searchParams.get("status")));
  }
  if (v1.match(/^admin\/book-orders\/[^/]+\/approve$/) && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const body = await readJson<{ reference?: string }>(req).catch(() => ({}) as { reference?: string });
    return json(await books.adminApproveOrder(v1.split("/")[2], body?.reference));
  }
  if (v1.match(/^admin\/book-orders\/[^/]+\/reject$/) && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const body = await readJson<{ reason?: string }>(req).catch(() => ({}) as { reason?: string });
    return json(await books.adminRejectOrder(v1.split("/")[2], body?.reason));
  }
  return undefined;
}
