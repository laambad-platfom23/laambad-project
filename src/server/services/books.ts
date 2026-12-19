/**
 * A2 — Books (PDF): free or paid. Admins publish them; students read / download them.
 *
 * Security:
 *  - the stored file location (books.file_url) is NEVER sent to the browser; the PDF is streamed
 *    through GET /api/v1/books/:id/file after an access check, in parts (HTTP Range) for the in-app
 *    pdf.js reader. Books are read, not downloaded (A12): no download link, the reader draws pages;
 *  - on Vercel the PDF goes to Blob under books-private/<book id>/<256-bit random>.pdf (unguessable);
 *    locally it is written to .private-uploads/ (outside public/);
 *  - paid access only after an APPROVED WaafiPay answer or an admin approval of a manual EVC request.
 */
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { can, type AuthUser } from "@/lib/auth/request";
import { fromMinor, toMinor } from "@/server/money";
import { isWaafiPayConfigured, normalizeSomaliMobile } from "@/server/waafipay";
import { assertSettleable, settlePaid } from "./settle";
import { onlyRow, waafiCheckout } from "./waafi-checkout";
import { slugify } from "./learning-paths";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { assertUuid, isUuid } from "@/lib/uuid";
import { notify, notifyBook, notifyOrderStatus, notifyPaymentRejected } from "@/server/notify";
import { campaignPrice } from "./campaigns";
import { examGrantsBook } from "./exam-prep";
import * as coupons from "@/server/services/coupons";

const MAX_PDF_BYTES = 200 * 1024 * 1024;
const MAX_SERVER_UPLOAD = 4 * 1024 * 1024; // Vercel functions accept ~4.5 MB request bodies
const LOCAL_DIR = path.join(process.cwd(), ".private-uploads", "books");
const BLOB_PREFIX = "books-private";

type BookRow = NonNullable<Awaited<ReturnType<typeof prisma.book.findFirst>>>;

async function uniqueBookSlug(base: string, exceptId?: string) {
  let slug = slugify(base);
  for (let i = 2; i < 50; i++) {
    const taken = await prisma.book.findFirst({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) } });
    if (!taken) return slug;
    slug = `${slugify(base)}-${i}`;
  }
  return `${slugify(base)}-${newId().slice(0, 6)}`;
}

function priceMinor(b: Pick<BookRow, "id" | "isFree" | "price">) {
  // A18: a running discount campaign lowers the price (the same price is shown and charged)
  return b.isFree ? 0 : campaignPrice("book", b.id, toMinor(b.price));
}

/** Has this user paid for / may read this book? */
export async function hasAccess(user: AuthUser, b: BookRow) {
  if (can(user, "catalog")) return true;
  if (b.createdBy && b.createdBy === user.user_id && !b.deletedAt) return true; // A14: the instructor's own book
  if (b.deletedAt) return false;
  // A22: the reference book of an exam prep the user has (it may be a book that is not sold on its own)
  if (b.status !== "published") return examGrantsBook(user, b.id);
  if (priceMinor(b) === 0) return true;
  const paid = await prisma.bookOrder.findFirst({
    where: { bookId: b.id, userId: user.user_id, status: "paid" },
    select: { id: true },
  });
  return !!paid || examGrantsBook(user, b.id);
}

/**
 * D6: may this user have the AI write questions from the book's pages? Only the book's owner or someone who
 * manages the catalog: a book being linked to an exam (or readable) does not let its pages be fed to the AI.
 */
export function mayWriteQuestionsFrom(user: AuthUser, b: { createdBy: string | null }) {
  return can(user, "catalog") || (!!b.createdBy && b.createdBy === user.user_id);
}

type Extra = {
  owned?: boolean;
  pending?: boolean;
  admin?: boolean;
  rating?: { average: number; count: number };
  course?: { id: string; title: string; slug: string } | null;
  progress?: { last_page: number; percent: number } | null;
};

function view(b: BookRow, extra?: Extra) {
  return {
    id: b.id,
    title: b.title,
    slug: b.slug,
    author: b.author,
    description: b.description,
    cover_url: b.coverUrl,
    is_free: priceMinor(b) === 0,
    price: priceMinor(b), // cents
    // A36: the price before a running campaign (only when the campaign lowers it), for the crossed-out price
    ...(!b.isFree && priceMinor(b) < toMinor(b.price) ? { list_price: toMinor(b.price) } : {}),
    currency: b.currency,
    status: b.status,
    has_file: !!b.fileUrl,
    file_size: b.fileSize != null ? Number(b.fileSize) : null,
    created_at: b.createdAt.toISOString(),
    page_count: b.pageCount ?? null,
    rating: extra?.rating ?? { average: 0, count: 0 },
    /** A12: "Practise what this book teaches" */
    course: extra?.course ?? null,
    ...(extra?.progress !== undefined ? { progress: extra.progress } : {}),
    ...(extra?.owned !== undefined ? { owned: extra.owned } : {}),
    ...(extra?.pending !== undefined ? { payment_pending: extra.pending } : {}),
    ...(extra?.admin
      ? {
          file_name: b.fileName,
          course_id: b.courseId,
          // A14: the review of an instructor's book
          review_note: b.reviewNote ?? null,
          submitted_at: b.submittedAt?.toISOString() ?? null,
          created_by: b.createdBy ?? null,
        }
      : {}),
  };
}

/** Ratings, related courses and (for a signed-in reader) progress of a list of books, in 3 queries. */
async function decorations(rows: BookRow[], userId: string | null) {
  const ids = rows.map((r) => r.id);
  const courseIds = [...new Set(rows.map((r) => r.courseId).filter((x): x is string => !!x))];
  const [ratings, courses, progress] = await Promise.all([
    ids.length
      ? prisma.bookReview.groupBy({ by: ["bookId"], where: { bookId: { in: ids }, deletedAt: null }, _avg: { rating: true }, _count: { _all: true } })
      : Promise.resolve([]),
    courseIds.length
      ? prisma.course.findMany({ where: { id: { in: courseIds }, deletedAt: null, status: "published" }, select: { id: true, title: true, slug: true } })
      : Promise.resolve([]),
    userId && ids.length
      ? prisma.bookProgress.findMany({ where: { userId, bookId: { in: ids } }, select: { bookId: true, lastPage: true, pageCount: true } })
      : Promise.resolve([]),
  ]);
  const rating = new Map(ratings.map((r) => [r.bookId, { average: Math.round((r._avg.rating ?? 0) * 10) / 10, count: r._count._all }]));
  const course = new Map(courses.map((c) => [c.id, { id: c.id, title: decodeHtmlEntities(c.title), slug: c.slug }]));
  const prog = new Map(
    progress.map((p) => {
      const total = p.pageCount ?? 0;
      return [p.bookId, { last_page: p.lastPage, percent: total ? Math.min(100, Math.round((p.lastPage / total) * 100)) : 0 }];
    })
  );
  return (b: BookRow) => ({
    rating: rating.get(b.id) ?? { average: 0, count: 0 },
    course: b.courseId ? course.get(b.courseId) ?? null : null,
    ...(userId ? { progress: prog.get(b.id) ?? null } : {}),
  });
}

async function ownership(userId: string, bookIds: string[]) {
  if (!bookIds.length) return { paid: new Set<string>(), pending: new Set<string>() };
  const rows = await prisma.bookOrder.findMany({
    where: { userId, bookId: { in: bookIds }, status: { in: ["paid", "pending"] } },
    select: { bookId: true, status: true },
  });
  return {
    paid: new Set(rows.filter((r) => r.status === "paid").map((r) => r.bookId)),
    pending: new Set(rows.filter((r) => r.status === "pending").map((r) => r.bookId)),
  };
}

/** Public list (published) — with owned flags when signed in; admins see every book. */
export async function listBooks(user: AuthUser | null) {
  const admin = can(user, "catalog");
  const rows = await prisma.book.findMany({
    where: { deletedAt: null, ...(admin ? {} : { status: "published" }) },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const deco = await decorations(rows, user?.user_id ?? null);
  if (!user) return rows.map((b) => view(b, deco(b)));
  const own = await ownership(user.user_id, rows.map((r) => r.id));
  return rows.map((b) =>
    view(b, {
      ...deco(b),
      owned: admin || priceMinor(b) === 0 || own.paid.has(b.id),
      pending: own.pending.has(b.id),
      admin,
    })
  );
}

export async function getBook(user: AuthUser | null, slugOrId: string) {
  const b = await prisma.book.findFirst({ where: { deletedAt: null, ...(isUuid(slugOrId) ? { id: slugOrId } : { slug: slugOrId }) } });
  const admin = can(user, "catalog");
  const owner = !!b && !!user && b.createdBy === user.user_id;
  const viaExam = !!b && !!user && !admin && !owner ? await examGrantsBook(user, b.id) : false;
  if (!b || (!admin && !owner && !viaExam && b.status !== "published")) throw Err.notFound("book not found");
  const deco = (await decorations([b], user?.user_id ?? null))(b);
  if (!user) return view(b, deco);
  const own = await ownership(user.user_id, [b.id]);
  return view(b, { ...deco, owned: admin || owner || viaExam || priceMinor(b) === 0 || own.paid.has(b.id), pending: own.pending.has(b.id), admin: admin || owner });
}

/** My books: bought (or waiting for approval) and free books I have opened, most recent first. */
export async function myBooks(user: AuthUser) {
  const [orders, opened] = await Promise.all([
    prisma.bookOrder.findMany({
      where: { userId: user.user_id, status: { in: ["paid", "pending"] } },
      orderBy: { createdAt: "desc" },
      include: { book: true },
    }),
    prisma.bookProgress.findMany({ where: { userId: user.user_id }, orderBy: { updatedAt: "desc" }, include: { book: true } }),
  ]);
  const seen = new Map<string, { b: BookRow; owned: boolean; pending: boolean }>();
  for (const p of opened) {
    if (!p.book || p.book.deletedAt || p.book.status !== "published") continue;
    seen.set(p.bookId, { b: p.book, owned: priceMinor(p.book) === 0, pending: false });
  }
  for (const o of orders) {
    if (!o.book || o.book.deletedAt) continue;
    const cur = seen.get(o.bookId);
    if (cur?.owned && priceMinor(o.book) > 0) continue;
    seen.set(o.bookId, { b: o.book, owned: (cur?.owned ?? false) || o.status === "paid", pending: o.status === "pending" && !cur?.owned });
  }
  const list = [...seen.values()];
  const deco = await decorations(list.map((x) => x.b), user.user_id);
  return list.map((x) => view(x.b, { ...deco(x.b), owned: x.owned, pending: x.pending }));
}

// ── Admin ──

type BookInput = {
  title?: string;
  slug?: string;
  author?: string | null;
  description?: string | null;
  cover_url?: string | null;
  is_free?: boolean;
  price?: number; // cents
  status?: string;
  /** A12: related course ("Practise what this book teaches"), or null */
  course_id?: string | null;
  page_count?: number | null;
};

function cleanBook(input: BookInput) {
  const data: Record<string, unknown> = {};
  if (input.title !== undefined) {
    const t = String(input.title).trim();
    if (!t) throw Err.invalidInput("title is required");
    data.title = t.slice(0, 255);
  }
  if (input.author !== undefined) data.author = input.author ? String(input.author).trim().slice(0, 255) : null;
  if (input.description !== undefined) data.description = input.description ? String(input.description).slice(0, 20_000) : null;
  if (input.cover_url !== undefined) {
    const c = String(input.cover_url ?? "").trim();
    if (c && !/^https?:\/\//i.test(c) && !c.startsWith("/")) throw Err.invalidInput("cover must be a URL");
    data.coverUrl = c ? c.slice(0, 1024) : null;
  }
  if (input.price !== undefined) {
    const cents = Math.round(Number(input.price));
    if (!Number.isFinite(cents) || cents < 0 || cents > 100_000_00) throw Err.invalidInput("invalid price");
    data.price = fromMinor(cents);
  }
  if (input.is_free !== undefined) data.isFree = !!input.is_free;
  if (input.status !== undefined) {
    if (!["draft", "published"].includes(String(input.status))) throw Err.invalidInput("invalid status");
    data.status = String(input.status);
  }
  if (input.course_id !== undefined) {
    const c = String(input.course_id ?? "").trim();
    if (c && !isUuid(c)) throw Err.invalidInput("invalid course");
    data.courseId = c || null;
  }
  if (input.page_count !== undefined) {
    const n = input.page_count == null ? null : Math.round(Number(input.page_count));
    if (n != null && (!Number.isFinite(n) || n < 1 || n > 20_000)) throw Err.invalidInput("invalid page count");
    data.pageCount = n;
  }
  return data;
}

async function assertCourse(courseId: unknown, user?: AuthUser) {
  if (!courseId) return;
  const c = await prisma.course.findFirst({ where: { id: String(courseId), deletedAt: null }, select: { id: true, instructorId: true } });
  if (!c) throw Err.invalidInput("the related course was not found");
  // an instructor links a book only to one of their own courses
  if (user && !can(user, "catalog") && c.instructorId !== user.user_id) throw Err.invalidInput("choose one of your own courses");
}

function requireBookStaff(user: AuthUser) {
  if (!can(user, "catalog") && user.role !== "instructor") throw Err.forbidden();
}

/** A14: admins manage every book; an instructor only the books they added. */
async function bookForStaff(user: AuthUser, id: string) {
  requireBookStaff(user);
  assertUuid(id, "book not found");
  const b = await prisma.book.findFirst({ where: { id, deletedAt: null } });
  if (!b || (!can(user, "catalog") && b.createdBy !== user.user_id)) throw Err.notFound("book not found");
  return b;
}

/** A14: the books of the "Books" management page — admins: every book (with its author account); instructors: theirs. */
export async function staffBooks(user: AuthUser) {
  requireBookStaff(user);
  const admin = can(user, "catalog");
  const rows = await prisma.book.findMany({
    where: { deletedAt: null, ...(admin ? {} : { createdBy: user.user_id }) },
    orderBy: [{ updatedAt: "desc" }],
    take: 1000,
  });
  const ownerIds = [...new Set(rows.map((r) => r.createdBy).filter((x): x is string => !!x))];
  const owners = ownerIds.length
    ? await prisma.user.findMany({ where: { id: { in: ownerIds } }, select: { id: true, name: true, role: { select: { slug: true } } } })
    : [];
  const ownerBy = new Map(owners.map((o) => [o.id, o]));
  const deco = await decorations(rows, null);
  return rows.map((b) => {
    const o = b.createdBy ? ownerBy.get(b.createdBy) : undefined;
    return {
      ...view(b, { ...deco(b), admin: true }),
      owner: o ? { id: o.id, name: o.name, role: o.role.slug } : null,
      mine: b.createdBy === user.user_id,
    };
  });
}

/** A14: books waiting for an admin (the sidebar badge). */
export async function pendingBookCount() {
  return { total: await prisma.book.count({ where: { deletedAt: null, status: "pending" } }) };
}

/** A14: the instructor sends the book for review — it needs a title, the PDF and a valid price. Admins are told. */
export async function submitBook(user: AuthUser, id: string) {
  const b = await bookForStaff(user, id);
  if (b.status === "published") throw Err.invalidInput("this book is already published");
  if (!b.fileUrl) throw Err.invalidInput("upload the PDF before sending the book for review");
  if (!b.isFree && toMinor(b.price) <= 0) throw Err.invalidInput("a paid book needs a price");
  const t = now();
  const row = await prisma.book.update({ where: { id: b.id }, data: { status: "pending", submittedAt: t, reviewNote: null, updatedAt: t } });
  const admins = await prisma.user.findMany({ where: { deletedAt: null, isActive: true, role: { slug: "admin" } }, select: { id: true }, take: 20 });
  const who = await prisma.user.findFirst({ where: { id: user.user_id }, select: { name: true } });
  for (const a of admins) {
    if (a.id === user.user_id) continue;
    notify({
      userId: a.id,
      kind: "book_review",
      ref: `${b.id}:${t.getTime()}`,
      title: `New book to review: ${b.title}`,
      body: `${who?.name ?? "An instructor"} sent a book for review.`,
      link: "/dashboard/books/manage?status=pending",
    });
  }
  return view(row, { admin: true });
}

/** A14: the admin approves (publishes) or sends the book back with what to change. The instructor is told. */
export async function reviewBook(user: AuthUser, id: string, input: { approve?: boolean; note?: string | null }) {
  if (!can(user, "catalog")) throw Err.forbidden();
  const b = await bookForStaff(user, id);
  if (b.status !== "pending") throw Err.invalidInput("this book is not waiting for review");
  const note = String(input.note ?? "").trim().slice(0, 2000);
  const t = now();
  let row: BookRow;
  if (input.approve) {
    if (!b.fileUrl) throw Err.invalidInput("the book has no PDF");
    row = await prisma.book.update({ where: { id: b.id }, data: { status: "published", reviewNote: null, updatedAt: t } });
  } else {
    if (!note) throw Err.invalidInput("write what the instructor should change");
    row = await prisma.book.update({ where: { id: b.id }, data: { status: "rejected", reviewNote: note, updatedAt: t } });
  }
  if (b.createdBy && b.createdBy !== user.user_id) {
    notify({
      userId: b.createdBy,
      kind: input.approve ? "book_approved" : "book_changes",
      ref: `${b.id}:${t.getTime()}`,
      title: input.approve ? `Your book is published: ${b.title}` : `Changes requested for your book: ${b.title}`,
      body: input.approve ? (note || "Students can now find it in Books.") : note,
      link: input.approve ? `/books/${encodeURIComponent(b.slug)}` : "/dashboard/books/manage",
    });
  }
  return view(row, { admin: true });
}

export async function createBook(user: AuthUser, input: BookInput) {
  requireBookStaff(user);
  if (!can(user, "catalog")) input = { ...input, status: undefined }; // an instructor's book starts as a draft
  return createBookInner(user, input);
}

async function createBookInner(user: AuthUser, input: BookInput) {
  const data = cleanBook(input);
  await assertCourse(data.courseId, user);
  if (!data.title) throw Err.invalidInput("title is required");
  if (data.isFree === false && !(data.price && toMinor(data.price as never) > 0)) {
    throw Err.invalidInput("a paid book needs a price");
  }
  const t = now();
  const row = await prisma.book.create({
    data: {
      id: newId(),
      slug: await uniqueBookSlug(input.slug?.trim() || String(data.title)),
      createdBy: user.user_id,
      createdAt: t,
      updatedAt: t,
      ...(data as { title: string }),
    },
  });
  return view(row, { admin: true });
}

export async function updateBook(user: AuthUser, id: string, input: BookInput) {
  const b = await bookForStaff(user, id);
  // instructors publish only through the review; they may take a book back to draft
  if (!can(user, "catalog") && input.status !== undefined && input.status !== "draft") {
    throw Err.invalidInput("send the book for review — an admin publishes it");
  }
  const data = cleanBook(input);
  await assertCourse(data.courseId, user);
  if (input.slug !== undefined && input.slug.trim() && slugify(input.slug) !== b.slug) {
    data.slug = await uniqueBookSlug(input.slug, id);
  }
  const isFree = (data.isFree as boolean | undefined) ?? b.isFree;
  const price = data.price !== undefined ? toMinor(data.price as never) : toMinor(b.price);
  if (!isFree && price <= 0) throw Err.invalidInput("a paid book needs a price");
  const status = (data.status as string | undefined) ?? b.status;
  if (status === "published" && !b.fileUrl) throw Err.invalidInput("upload the PDF before publishing");
  const row = await prisma.book.update({ where: { id }, data: { ...data, updatedAt: now() } });
  return view(row, { admin: true });
}

export async function deleteBook(user: AuthUser, id: string) {
  const b = await bookForStaff(user, id);
  if (!can(user, "catalog") && b.status === "published") throw Err.invalidInput("a published book can only be removed by an admin");
  await prisma.book.update({ where: { id }, data: { deletedAt: now(), status: "draft", updatedAt: now() } });
  return { ok: true };
}

function isPdf(buf: Uint8Array) {
  return buf.length > 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46; // %PDF
}
function safeFileName(name: string) {
  return (name || "book.pdf").replace(/[^\w.\- ]+/g, "_").slice(0, 200) || "book.pdf";
}

/**
 * Step 1 of an upload. On Vercel (Blob configured) returns a short-lived client token that only
 * allows one PDF at one random path; the browser uploads straight to Blob (no 4.5 MB limit).
 * Without Blob (local dev) the browser posts the file to the server instead.
 */
export async function uploadTicket(user: AuthUser, bookId: string) {
  const b = await bookForStaff(user, bookId);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { mode: "server" as const, max_bytes: MAX_PDF_BYTES };
  const { generateClientTokenFromReadWriteToken } = await import("@vercel/blob/client");
  const pathname = `${BLOB_PREFIX}/${b.id}/${randomBytes(32).toString("hex")}.pdf`;
  const token = await generateClientTokenFromReadWriteToken({
    token: process.env.BLOB_READ_WRITE_TOKEN,
    pathname,
    allowedContentTypes: ["application/pdf"],
    maximumSizeInBytes: MAX_PDF_BYTES,
    validUntil: Date.now() + 15 * 60_000,
    addRandomSuffix: false,
  });
  return { mode: "blob" as const, pathname, token, max_bytes: MAX_PDF_BYTES };
}

/** Step 2 (Blob mode): attach the uploaded blob to the book after checking where it lives. */
export async function attachBlobFile(user: AuthUser, bookId: string, input: { url?: string; file_name?: string; size?: number }) {
  const b = await bookForStaff(user, bookId);
  let u: URL;
  try {
    u = new URL(String(input.url ?? ""));
  } catch {
    throw Err.invalidInput("invalid file url");
  }
  const okHost = u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com");
  const okPath = new RegExp(`^/${BLOB_PREFIX}/${b.id}/[0-9a-f]{64}\\.pdf$`).test(u.pathname);
  if (!okHost || !okPath) throw Err.invalidInput("file must be uploaded through the book upload");
  // confirm it really is a PDF
  const head = await fetch(u.toString(), { headers: { Range: "bytes=0-7" } }).catch(() => null);
  if (!head || !head.ok) throw Err.invalidInput("uploaded file not found");
  const first = new Uint8Array(await head.arrayBuffer());
  if (!isPdf(first)) throw Err.invalidInput("the file is not a PDF");
  const size = Math.max(0, Math.floor(Number(input.size) || 0));
  const row = await prisma.book.update({
    where: { id: b.id },
    data: { fileUrl: `${u.origin}${u.pathname}`, fileName: safeFileName(String(input.file_name ?? "")), fileSize: size ? BigInt(size) : null, updatedAt: now() },
  });
  return view(row, { admin: true });
}

/** Server-side upload (local dev, or small files when Blob is configured). */
export async function uploadServerFile(user: AuthUser, bookId: string, file: File) {
  const b = await bookForStaff(user, bookId);
  if (file.size > (process.env.BLOB_READ_WRITE_TOKEN ? MAX_SERVER_UPLOAD : MAX_PDF_BYTES)) {
    throw Err.invalidInput("file too large for this upload");
  }
  const buf = new Uint8Array(await file.arrayBuffer());
  if (!isPdf(buf)) throw Err.invalidInput("the file is not a PDF");
  const name = `${randomBytes(32).toString("hex")}.pdf`;
  let fileUrl: string;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`${BLOB_PREFIX}/${b.id}/${name}`, Buffer.from(buf), {
      access: "public",
      contentType: "application/pdf",
      addRandomSuffix: false,
    });
    fileUrl = blob.url;
  } else {
    await mkdir(LOCAL_DIR, { recursive: true });
    await writeFile(path.join(LOCAL_DIR, name), buf);
    fileUrl = `local:${name}`;
  }
  const row = await prisma.book.update({
    where: { id: b.id },
    data: { fileUrl, fileName: safeFileName(file.name), fileSize: BigInt(file.size), updatedAt: now() },
  });
  return view(row, { admin: true });
}

/**
 * Stream the PDF to a user who may read it, for the in-app reader (A12): always "inline", never as a
 * download, and in parts — pdf.js asks for byte ranges, so a 200-page book opens without loading all of
 * it first. The storage URL never leaves the server.
 */
/** A40: the whole PDF of a book, for the server (AI reading): Vercel Blob URL, or a `local:` file in development */
export async function readBookPdf(fileUrl: string): Promise<Uint8Array> {
  if (fileUrl.startsWith("local:")) {
    const name = fileUrl.slice("local:".length);
    if (!/^[0-9a-f]{64}\.pdf$/.test(name)) throw new Error("bad local book file");
    return new Uint8Array(await readFile(path.join(LOCAL_DIR, name)));
  }
  const res = await fetch(fileUrl, { cache: "no-store", signal: AbortSignal.timeout(40_000) });
  if (!res.ok) throw new Error(`book file ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

export async function streamFile(user: AuthUser, bookId: string, range?: string | null): Promise<Response> {
  assertUuid(bookId, "book not found");
  const b = await prisma.book.findFirst({ where: { id: bookId, deletedAt: null } });
  if (!b || !b.fileUrl) throw Err.notFound("book not found");
  if (!(await hasAccess(user, b))) {
    throw new ApiError(402, "payment_required", "buy this book to read it");
  }
  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Content-Disposition": "inline",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  });
  const want = /^bytes=(\d+)-(\d*)$/.exec(String(range ?? "").trim());
  if (b.fileUrl.startsWith("local:")) {
    const name = b.fileUrl.slice("local:".length);
    if (!/^[0-9a-f]{64}\.pdf$/.test(name)) throw Err.notFound("book not found");
    const data = await readFile(path.join(LOCAL_DIR, name)).catch(() => null);
    if (!data) throw Err.notFound("book file missing");
    if (want) {
      const start = Number(want[1]);
      const end = Math.min(data.length - 1, want[2] ? Number(want[2]) : data.length - 1);
      if (start >= data.length || start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${data.length}` } });
      headers.set("Content-Range", `bytes ${start}-${end}/${data.length}`);
      headers.set("Content-Length", String(end - start + 1));
      return new Response(new Uint8Array(data.subarray(start, end + 1)), { status: 206, headers });
    }
    headers.set("Content-Length", String(data.length));
    return new Response(new Uint8Array(data), { status: 200, headers });
  }
  const upstream = await fetch(b.fileUrl, want ? { headers: { Range: `bytes=${want[1]}-${want[2]}` } } : undefined).catch(() => null);
  if (!upstream || !(upstream.ok || upstream.status === 206) || !upstream.body) throw new ApiError(502, "file_unavailable", "could not load the book, try again");
  const len = upstream.headers.get("content-length");
  if (len) headers.set("Content-Length", len);
  const cr = upstream.headers.get("content-range");
  if (upstream.status === 206 && cr) headers.set("Content-Range", cr);
  return new Response(upstream.body, { status: upstream.status === 206 ? 206 : 200, headers });
}

// ── Buying ──

function orderView(o: { id: string; bookId: string; amount: Parameters<typeof toMinor>[0]; currency: string; status: string; provider: string }) {
  return { id: o.id, book_id: o.bookId, amount: toMinor(o.amount), currency: o.currency, status: o.status, provider: o.provider };
}

export async function buyable(user: AuthUser, bookId: string) {
  assertUuid(bookId, "book not found");
  const b = await prisma.book.findFirst({ where: { id: bookId, deletedAt: null, status: "published" } });
  if (!b) throw Err.notFound("book not found");
  const paid = await prisma.bookOrder.findFirst({ where: { bookId, userId: user.user_id, status: "paid" } });
  if (paid) throw Err.conflict("already_owned", "you already have this book");
  return b;
}

/** Price after an optional coupon (A11). A code that does not apply is an error, never a silent full price. */
export async function priceWithCoupon(b: BookRow, couponCode: string | null | undefined, userId: string, excludeOrderId?: string | null) {
  const list = priceMinor(b);
  if (!couponCode?.trim()) return { amount: list, couponId: null as string | null };
  const r = await coupons.evaluate(couponCode, "book", list, { bookId: b.id, userId, excludeOrderId });
  if (!r.valid) throw Err.invalidInput(`coupon: ${r.message}`);
  return { amount: r.amount_minor, couponId: r.coupon_id };
}

/** Checkout preview of a coupon on a book (signed in). */
export async function previewCoupon(bookId: string, code: string, userId: string) {
  assertUuid(bookId, "book not found");
  const b = await prisma.book.findFirst({ where: { id: bookId, deletedAt: null, status: "published" } });
  if (!b) throw Err.notFound("book not found");
  return coupons.previewView(await coupons.evaluate(code, "book", priceMinor(b), { bookId: b.id, userId }), b.currency);
}

/** A coupon brought the price to 0: the order is settled at once (F6: with its coupon use held and counted). */
export async function settleFree(user: AuthUser, b: BookRow, couponId: string | null) {
  const t = now();
  const row = await prisma.$transaction(async (tx) => {
    await coupons.holdIn(tx, [couponId]);
    const created = await tx.bookOrder.create({
      data: { id: newId(), bookId: b.id, userId: user.user_id, amount: fromMinor(0), currency: b.currency, status: "paid", provider: "free", couponId, paidAt: t, createdAt: t, updatedAt: t },
    });
    await coupons.countUseIn(couponId, tx, { kind: "book", id: created.id });
    return created;
  });
  notifyBook(user.user_id, row.id, b.title);
  return row;
}

/** WaafiPay (EVC Plus / Zaad / Sahal) — same guards as the course checkout. */
export async function payWithWaafi(user: AuthUser, bookId: string, input: { phone?: string; coupon_code?: string }) {
  const b = await buyable(user, bookId);
  if (priceMinor(b) === 0) throw Err.conflict("free_book", "this book is free");
  const { amount, couponId } = await priceWithCoupon(b, input.coupon_code, user.user_id);
  if (amount === 0) {
    const row = await settleFree(user, b, couponId);
    return { ...orderView(row), outcome: "approved" as const, message: "Your book is ready." };
  }
  if (!isWaafiPayConfigured()) {
    throw new ApiError(503, "waafipay_not_configured", "WaafiPay is not available right now. Please use manual payment.");
  }
  if (b.currency.toUpperCase() !== "USD") throw Err.invalidInput("WaafiPay accepts USD only");
  const msisdn = normalizeSomaliMobile(input.phone);
  if (!msisdn) throw Err.invalidInput("enter a valid Somali mobile number (e.g. 61 234 5678)");

  const t = now();
  const recent = await prisma.bookOrder.findMany({
    where: { userId: user.user_id, provider: "wafi", createdAt: { gte: new Date(t.getTime() - 10 * 60_000) } },
    select: { bookId: true, status: true, createdAt: true },
  });
  if (recent.length >= 5) throw new ApiError(429, "too_many_attempts", "Too many payment attempts. Please wait a few minutes.");
  if (recent.some((r) => r.bookId === bookId && r.status === "pending" && r.createdAt >= new Date(t.getTime() - 3 * 60_000))) {
    throw Err.conflict("payment_in_progress", "A payment for this book is already waiting for your PIN.");
  }

  const result = await waafiCheckout({
    userId: user.user_id,
    msisdn,
    currency: b.currency,
    description: `Laambad book: ${b.title}`.slice(0, 100),
    lines: [{ kind: "book", productId: bookId, amountMinor: amount, currency: b.currency, couponId }],
  });
  const row = onlyRow(result, "book");
  const outcome = result.outcome;
  if (outcome.kind === "approved") {
    return { ...orderView({ ...row, status: "paid" }), outcome: "approved" as const, message: "Payment received. Your book is ready." };
  }
  if (outcome.kind === "declined") {
    return { ...orderView({ ...row, status: "failed" }), outcome: "declined" as const, message: outcome.message };
  }
  return {
    ...orderView(row),
    outcome: "unknown" as const,
    message: "We could not confirm the payment yet. If money was taken, the book will open after we verify it.",
  };
}

/**
 * Manual request: the student sends the money (EVC Plus or Salaam Bank) and tells us the sender number
 * and/or the transaction reference; an admin approves it on the Orders page.
 */
export async function requestManual(user: AuthUser, bookId: string, input: { sender_phone?: string; reference?: string; coupon_code?: string }) {
  const b = await buyable(user, bookId);
  if (priceMinor(b) === 0) throw Err.conflict("free_book", "this book is free");
  // one open request per book: it is updated, and re-pricing it is not a second use of its coupon (F6)
  const open = await prisma.bookOrder.findFirst({
    where: { bookId, userId: user.user_id, provider: "offline", status: "pending" },
  });
  const { amount, couponId } = await priceWithCoupon(b, input.coupon_code, user.user_id, open?.id);
  if (amount === 0) return orderView(await settleFree(user, b, couponId));
  const reference = (input.reference ?? "").replace(/[^\w\-./ #]/g, "").trim().slice(0, 64) || null;
  const senderRaw = String(input.sender_phone ?? "").trim();
  const sender = senderRaw ? normalizeSomaliMobile(senderRaw) : null;
  if (senderRaw && !sender) throw Err.invalidInput("enter a valid Somali mobile number for the sender");
  if (!sender && !reference) throw Err.invalidInput("enter the number you paid from, or the transaction / bank reference");
  const t = now();
  // F6: the coupon use is held with the row write (an updated row first takes its own lock, as settle does)
  const row = await prisma.$transaction(async (tx) => {
    if (open) {
      const updated = await tx.bookOrder.update({
        where: { id: open.id },
        data: { amount: fromMinor(amount), couponId, providerRefId: sender ?? open.providerRefId, transactionId: reference ?? open.transactionId, updatedAt: t },
      });
      await coupons.holdIn(tx, [couponId], { exclude: [open.id] });
      return updated;
    }
    await coupons.holdIn(tx, [couponId]);
    return tx.bookOrder.create({
        data: {
          id: newId(),
          bookId,
          userId: user.user_id,
          amount: fromMinor(amount),
          currency: b.currency,
          status: "pending",
          provider: "offline",
          providerRefId: sender,
          transactionId: reference,
          couponId,
          createdAt: t,
          updatedAt: t,
        },
      });
  });
  return orderView(row);
}

export async function adminOrders(status?: string | null) {
  const rows = await prisma.bookOrder.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: "desc" },
    take: 300,
    include: {
      book: { select: { id: true, title: true, slug: true } },
      user: { select: { id: true, name: true, email: true, phone: true } },
    },
  });
  return rows.map((o) => ({
    ...orderView(o),
    book_title: o.book?.title,
    book_slug: o.book?.slug,
    student_name: o.user?.name,
    student_email: o.user?.email,
    student_phone: o.user?.phone ?? undefined,
    payer_phone: o.providerRefId && /^252\d{9}$/.test(o.providerRefId) ? `+${o.providerRefId}` : undefined,
    transaction_id: o.transactionId ?? undefined,
    note: o.note ?? undefined,
    paid_at: o.paidAt?.toISOString() ?? null,
    created_at: o.createdAt.toISOString(),
  }));
}

export async function adminApproveOrder(id: string, reference?: string) {
  assertUuid(id, "order not found");
  const o = await prisma.bookOrder.findFirst({ where: { id } });
  if (!o) throw Err.notFound("order not found");
  if (o.status === "paid") return { ok: true, already: true };
  assertSettleable(o.status);
  const ref = (reference ?? "").replace(/[^\w\-./ #]/g, "").trim().slice(0, 64);
  // F3: 0 rows changed → another settle got there first
  if (!(await settlePaid({ kind: "book", id }, { by: "admin", reference: ref }))) return { ok: true, already: true };
  return { ok: true };
}

/**
 * Admin (Phase 2): put a book order in another status by hand. Completed opens the book; Pending /
 * Cancelled / Refunded of a paid order closes it (a book is open only while a paid order exists) and gives
 * the coupon use back. Nothing is sent to WaafiPay.
 */
export async function adminSetOrderStatus(
  id: string,
  to: "paid" | "pending" | "cancelled" | "refunded",
  input: { reference?: string; note?: string } = {}
) {
  assertUuid(id, "order not found");
  const o = await prisma.bookOrder.findFirst({ where: { id }, include: { book: { select: { title: true } } } });
  if (!o) throw Err.notFound("order not found");
  const from = o.status;
  const wasPaid = from === "paid";
  const t = now();
  const ref = (input.reference ?? "").replace(/[^\w\-./ #]/g, "").trim().slice(0, 64);
  const note = (input.note ?? "").trim().slice(0, 500);
  const title = o.book?.title ?? "your book";
  if (to === "paid") {
    if (wasPaid) return { ok: true, already: true, from, status: from };
    assertSettleable(from);
    const owned = await prisma.bookOrder.findFirst({ where: { bookId: o.bookId, userId: o.userId, status: "paid", id: { not: o.id } }, select: { id: true } });
    if (owned) throw Err.conflict("already_owned", "the student already has this book (another paid order)");
    const changed = await settlePaid({ kind: "book", id }, { by: "admin", reference: ref, note });
    return changed ? { ok: true, from, status: "paid" } : { ok: true, already: true, from, status: "paid" };
  }
  if (from === to) return { ok: true, already: true, from, status: from };
  // F3: one transaction, and only from the status read above (see payments.adminSetPaymentStatus)
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.bookOrder.updateMany({
      where: { id, status: from },
      data: {
        status: to,
        ...(to === "pending" ? { paidAt: null } : {}),
        ...(ref ? { transactionId: ref } : {}),
        ...(note ? { note } : {}),
        updatedAt: t,
      },
    });
    if (count === 0) throw Err.conflict("status_changed", "this order changed meanwhile: reload it and try again");
    if (wasPaid) await coupons.releaseUseIn(o.couponId, tx);
  });
  if (to !== "pending" || wasPaid) notifyOrderStatus(o.userId, o.id, title, to, { kind: "book", note: note || undefined, closed: wasPaid });
  return { ok: true, from, status: to, access_closed: wasPaid };
}

export async function adminRejectOrder(id: string, reason?: string) {
  assertUuid(id, "order not found");
  const o = await prisma.bookOrder.findFirst({ where: { id } });
  if (!o) throw Err.notFound("order not found");
  if (o.status !== "pending") throw Err.conflict("not_pending", "only pending orders can be rejected");
  await prisma.bookOrder.update({
    where: { id },
    data: { status: "failed", note: (reason || "rejected by admin").slice(0, 500), updatedAt: now() },
  });
  const book = await prisma.book.findFirst({ where: { id: o.bookId }, select: { title: true } });
  notifyPaymentRejected(o.userId, o.id, book?.title ?? "your book", reason?.trim() || undefined);
  return { ok: true };
}

/**
 * Admin (A11): put a coupon on a pending book order. The amount is recomputed from the book price;
 * at 0 the order is settled and the book opens for the student.
 */
export async function adminApplyCoupon(id: string, code: string) {
  assertUuid(id, "order not found");
  const o = await prisma.bookOrder.findFirst({ where: { id }, include: { book: true } });
  if (!o || !o.book) throw Err.notFound("order not found");
  if (o.status !== "pending") throw Err.conflict("not_pending", "only pending orders can get a coupon");
  const r = await coupons.evaluate(code, "book", priceMinor(o.book), { bookId: o.bookId, userId: o.userId, excludeOrderId: o.id });
  if (!r.valid) throw Err.invalidInput(`coupon: ${r.message}`);
  const t = now();
  // F6: the order takes the coupon only while a use is free (its own reservation aside), under the coupon's lock
  await prisma.$transaction(async (tx) => {
    await tx.bookOrder.update({ where: { id }, data: { amount: fromMinor(r.amount_minor), couponId: r.coupon_id, updatedAt: t } });
    await coupons.holdIn(tx, [r.coupon_id], { exclude: [id] });
  });
  if (r.amount_minor === 0) {
    await settlePaid({ kind: "book", id }, { by: "admin", note: `coupon ${r.code} by admin` });
    return { ok: true, status: "paid", amount: 0 };
  }
  return { ok: true, status: "pending", amount: r.amount_minor };
}
