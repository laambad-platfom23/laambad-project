/** Research papers and categories. (moved from misc.ts) */
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { ser, toSlug } from "@/server/serialize";
import type { AuthUser } from "@/lib/auth/request";
import { isOnOurStorage } from "@/server/services/uploads";
import type { PaperStatus } from "@/server/validation/research";

/** D2: the author as every research answer shows them: no e-mail. */
const AUTHOR = { select: { id: true, name: true } } as const;

/** D2: the status the moderator's Approve button sets, and the only one everyone may read (the lists used to ask for "published", which nothing sets). */
const APPROVED: PaperStatus = "approved";

/**
 * D2: approved papers for everyone signed in; any other status only for its author and `research.moderate`.
 * Papers outside this filter answer 404, as if they did not exist.
 */
function visibleTo(user: AuthUser) {
  if (user.perms.includes("research.moderate")) return {};
  return { OR: [{ status: APPROVED }, { authorId: user.user_id }] };
}

/** D2: only the author and `research.moderate` change a paper; for anyone else it does not exist (404). */
function editableBy(user: AuthUser) {
  if (user.perms.includes("research.moderate")) return {};
  return { authorId: user.user_id };
}

/** D2: a paper's PDF must be an https file on our own storage. */
function checkPdfUrl(raw: string) {
  const url = raw.trim();
  if (!isOnOurStorage(url)) throw Err.invalidInput("pdf_url: must be an https file on Laambad's storage");
  return url;
}

export async function publicResearch(page = 1, pageSize = 20) {
  const take = Math.min(Math.max(pageSize, 1), 100);
  const skip = (Math.max(page, 1) - 1) * take;
  const where = { status: APPROVED, deletedAt: null };
  const [total, rows] = await Promise.all([
    prisma.researchPaper.count({ where }),
    prisma.researchPaper.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: { author: AUTHOR },
    }),
  ]);
  return {
    data: ser(
      rows.map((p) => ({
        id: p.id,
        title: p.title,
        abstract: p.abstract,
        pdf_url: p.pdfUrl,
        status: p.status,
        author_id: p.authorId,
        author: p.author,
        created_at: p.createdAt?.toISOString(),
      }))
    ),
    total,
    page: Math.max(page, 1),
  };
}

export async function listResearchCategories() {
  const rows = await prisma.researchCategory.findMany({
    where: { deletedAt: null },
    orderBy: { name: "asc" },
  });
  return ser(rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug })));
}

export async function createResearchCategory(input: { name: string; slug?: string }) {
  const t = now();
  const row = await prisma.researchCategory.create({
    data: {
      id: newId(),
      name: input.name.trim(),
      slug: (input.slug || toSlug(input.name)).trim(),
      createdAt: t,
      updatedAt: t,
    },
  });
  return ser({ id: row.id, name: row.name, slug: row.slug });
}

export async function updateResearchCategory(
  id: string,
  input: { name?: string; slug?: string }
) {
  const row = await prisma.researchCategory.update({
    where: { id },
    data: {
      name: input.name?.trim(),
      slug: input.slug?.trim(),
      updatedAt: now(),
    },
  });
  return ser({ id: row.id, name: row.name, slug: row.slug });
}

export async function deleteResearchCategory(id: string) {
  await prisma.researchCategory.update({
    where: { id },
    data: { deletedAt: now(), updatedAt: now() },
  });
}

export async function listResearchPapers(user: AuthUser, page = 1, pageSize = 20) {
  const take = Math.min(Math.max(pageSize, 1), 100);
  const skip = (Math.max(page, 1) - 1) * take;
  const where = { deletedAt: null, ...visibleTo(user) };
  const [total, rows] = await Promise.all([
    prisma.researchPaper.count({ where }),
    prisma.researchPaper.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: { author: AUTHOR },
    }),
  ]);
  return {
    data: ser(
      rows.map((p) => ({
        id: p.id,
        title: p.title,
        abstract: p.abstract,
        pdf_url: p.pdfUrl,
        status: p.status,
        author_id: p.authorId,
        author: p.author,
        created_at: p.createdAt?.toISOString(),
      }))
    ),
    total,
    page: Math.max(page, 1),
  };
}

/** One paper, if the user may see it (D2); otherwise 404. */
export async function getResearchPaper(user: AuthUser, id: string) {
  return paperAnswer({ id, deletedAt: null, ...visibleTo(user) });
}

/** The answer for one paper. Callers pass the access filter, or a paper they have just checked or written. */
async function paperAnswer(where: { id: string; deletedAt: null }) {
  const p = await prisma.researchPaper.findFirst({
    where,
    include: {
      author: AUTHOR,
      reviews: true,
    },
  });
  if (!p) throw Err.notFound("paper not found");
  return ser({
    id: p.id,
    title: p.title,
    abstract: p.abstract,
    pdf_url: p.pdfUrl,
    status: p.status,
    author_id: p.authorId,
    author: p.author,
    reviews: p.reviews,
    created_at: p.createdAt?.toISOString(),
  });
}

export async function createResearchPaper(
  user: AuthUser,
  input: { title: string; abstract?: string; pdf_url: string; category_ids?: string[] }
) {
  const t = now();
  const id = newId();
  await prisma.researchPaper.create({
    data: {
      id,
      authorId: user.user_id,
      title: input.title.trim(),
      abstract: input.abstract || null,
      pdfUrl: checkPdfUrl(input.pdf_url),
      status: "draft" satisfies PaperStatus,
      createdAt: t,
      updatedAt: t,
    },
  });
  if (input.category_ids?.length) {
    await prisma.researchPaperCategory.createMany({
      data: input.category_ids.map((categoryId) => ({
        researchPaperId: id,
        categoryId,
      })),
      skipDuplicates: true,
    });
  }
  return paperAnswer({ id, deletedAt: null });
}

export async function updateResearchPaper(
  user: AuthUser,
  id: string,
  input: { title?: string; abstract?: string; pdf_url?: string }
) {
  const pdfUrl = input.pdf_url === undefined ? undefined : checkPdfUrl(input.pdf_url);
  const p = await prisma.researchPaper.findFirst({ where: { id, deletedAt: null, ...editableBy(user) } });
  if (!p) throw Err.notFound("paper not found");
  await prisma.researchPaper.update({
    where: { id },
    data: {
      title: input.title?.trim(),
      abstract: input.abstract,
      pdfUrl,
      updatedAt: now(),
    },
  });
  return paperAnswer({ id, deletedAt: null });
}

export async function submitResearchPaper(user: AuthUser, id: string) {
  const p = await prisma.researchPaper.findFirst({ where: { id, deletedAt: null, ...editableBy(user) } });
  if (!p) throw Err.notFound("paper not found");
  await prisma.researchPaper.update({
    where: { id },
    data: { status: "submitted" satisfies PaperStatus, updatedAt: now() },
  });
  return paperAnswer({ id, deletedAt: null });
}

/** Moderators only (the route checks `research.moderate`). */
export async function setResearchPaperStatus(id: string, status: PaperStatus) {
  await prisma.researchPaper.update({
    where: { id },
    data: { status, updatedAt: now() },
  });
  return paperAnswer({ id, deletedAt: null });
}

export async function addResearchReview(
  user: AuthUser,
  paperId: string,
  input: { comment: string; rating?: number }
) {
  // D2: a reviewer reviews only papers they may read, so a review cannot be used to read a draft
  await getResearchPaper(user, paperId);
  const t = now();
  await prisma.researchReview.create({
    data: {
      id: newId(),
      paperId,
      reviewerId: user.user_id,
      comment: input.comment,
      rating: input.rating == null ? null : BigInt(input.rating),
      createdAt: t,
      updatedAt: t,
    },
  });
  return getResearchPaper(user, paperId);
}
