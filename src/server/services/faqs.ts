/** A21 — FAQ: an admin writes questions and answers (by category); everyone reads them on /faq. */
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { can, type AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";

type Row = Awaited<ReturnType<typeof prisma.faq.findMany>>[number];
const view = (f: Row) => ({
  id: f.id,
  question: f.question,
  answer: f.answer,
  category: f.category,
  sort_order: f.sortOrder,
  is_published: f.isPublished,
  updated_at: f.updatedAt.toISOString(),
});

/** GET faqs (public) */
export async function publicList() {
  const rows = await prisma.faq.findMany({ where: { deletedAt: null, isPublished: true }, orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }] });
  return { data: rows.map(view) };
}

const requireAdmin = (u: AuthUser) => {
  if (!can(u, "site")) throw Err.forbidden(); // A82: admin, editor
};

/** GET admin/faqs */
export async function adminList(user: AuthUser) {
  requireAdmin(user);
  const rows = await prisma.faq.findMany({ where: { deletedAt: null }, orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }] });
  return { data: rows.map(view) };
}

function clean(input: Record<string, unknown>) {
  const question = String(input.question ?? "").trim().slice(0, 500);
  const answer = String(input.answer ?? "").trim().slice(0, 8000);
  if (!question) throw Err.invalidInput("write the question");
  if (!answer) throw Err.invalidInput("write the answer");
  return {
    question,
    answer,
    category: String(input.category ?? "").trim().slice(0, 80) || "General",
    sortOrder: Math.round(Number(input.sort_order ?? 0)) || 0,
    isPublished: input.is_published === undefined ? true : !!input.is_published,
  };
}

/** POST admin/faqs */
export async function create(user: AuthUser, input: Record<string, unknown>) {
  requireAdmin(user);
  const t = now();
  return view(await prisma.faq.create({ data: { id: newId(), ...clean(input), createdAt: t, updatedAt: t } }));
}

/** PUT admin/faqs/:id */
export async function update(user: AuthUser, id: string, input: Record<string, unknown>) {
  requireAdmin(user);
  assertUuid(id, "question not found");
  const cur = await prisma.faq.findFirst({ where: { id, deletedAt: null } });
  if (!cur) throw Err.notFound("question not found");
  const merged = { ...view(cur), ...input };
  return view(await prisma.faq.update({ where: { id }, data: { ...clean(merged), updatedAt: now() } }));
}

/** DELETE admin/faqs/:id */
export async function remove(user: AuthUser, id: string) {
  requireAdmin(user);
  assertUuid(id, "question not found");
  await prisma.faq.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: now() } });
  return { ok: true };
}
