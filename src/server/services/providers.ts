/**
 * A25 — Training providers: institutions that offer courses on Laambad. Admins manage them; a course can
 * name its provider (Course settings), and the public sees each provider's page with its courses.
 */
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { can, type AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { toSlug } from "@/server/serialize";
import { mapCourseList } from "./courses";

type Row = Awaited<ReturnType<typeof prisma.trainingProvider.findMany>>[number];
const view = (p: Row, courses?: number) => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  logo_url: p.logoUrl,
  website: p.website,
  description: p.description,
  is_active: p.isActive,
  ...(courses !== undefined ? { course_count: courses } : {}),
});

async function counts(ids: string[]) {
  const g = await prisma.course.groupBy({
    by: ["providerId"],
    where: { providerId: { in: ids }, deletedAt: null, status: "published" },
    _count: { _all: true },
  });
  return new Map(g.map((x) => [x.providerId as string, x._count._all]));
}

/** public list (active providers) */
export async function publicList() {
  const rows = await prisma.trainingProvider.findMany({ where: { deletedAt: null, isActive: true }, orderBy: { name: "asc" } });
  const n = await counts(rows.map((r) => r.id));
  return { data: rows.map((r) => view(r, n.get(r.id) ?? 0)) };
}

/** public page: the provider and its published courses */
export async function publicBySlug(slug: string) {
  const p = await prisma.trainingProvider.findFirst({ where: { slug, deletedAt: null, isActive: true } });
  if (!p) throw Err.notFound("training provider not found");
  const rows = await prisma.course.findMany({
    where: { providerId: p.id, deletedAt: null, status: "published" },
    include: { instructor: { select: { id: true, name: true, email: true, avatarUrl: true } }, category: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const courses = (await mapCourseList(rows)).map((c) => {
    const { instructor, ...rest } = c as { instructor?: Record<string, unknown> };
    const { email: _e, ...pub } = instructor ?? {};
    void _e;
    return { ...rest, instructor: instructor ? pub : undefined };
  });
  return { ...view(p, courses.length), courses };
}

/** staff: every provider (for the course settings select and the admin page) */
export async function staffList(user: AuthUser) {
  if (!can(user, "catalog") && user.role !== "instructor") throw Err.forbidden();
  const rows = await prisma.trainingProvider.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" } });
  const n = await counts(rows.map((r) => r.id));
  return { data: rows.map((r) => view(r, n.get(r.id) ?? 0)) };
}

function clean(input: Record<string, unknown>, partial: boolean) {
  const out: { name?: string; logoUrl?: string | null; website?: string | null; description?: string | null; isActive?: boolean } = {};
  if (!partial || input.name !== undefined) {
    const name = String(input.name ?? "").trim();
    if (!name) throw Err.invalidInput("write the provider's name");
    if (name.length > 200) throw Err.invalidInput("the name is too long");
    out.name = name;
  }
  const url = (k: string, label: string) => {
    if (input[k] === undefined) return undefined;
    const v = String(input[k] ?? "").trim();
    if (!v) return null;
    if (!/^(https:\/\/|\/)\S+$/i.test(v) || v.length > 1000) throw Err.invalidInput(`${label} must be an https:// link`);
    return v;
  };
  out.logoUrl = url("logo_url", "the logo");
  out.website = url("website", "the website");
  if (input.description !== undefined) out.description = String(input.description ?? "").trim().slice(0, 5000) || null;
  if (input.is_active !== undefined) out.isActive = !!input.is_active;
  return out;
}

async function freeSlug(name: string, exceptId?: string) {
  const base = toSlug(name).slice(0, 200) || "provider";
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${base}-${i + 1}` : base;
    const clash = await prisma.trainingProvider.findFirst({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
    if (!clash) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export async function create(user: AuthUser, input: Record<string, unknown>) {
  if (!can(user, "catalog")) throw Err.forbidden();
  const d = clean(input, false);
  const t = now();
  const row = await prisma.trainingProvider.create({
    data: { id: newId(), name: d.name!, slug: await freeSlug(d.name!), logoUrl: d.logoUrl ?? null, website: d.website ?? null, description: d.description ?? null, isActive: d.isActive ?? true, createdAt: t, updatedAt: t },
  });
  return view(row, 0);
}

export async function update(user: AuthUser, id: string, input: Record<string, unknown>) {
  if (!can(user, "catalog")) throw Err.forbidden();
  assertUuid(id, "training provider not found");
  const cur = await prisma.trainingProvider.findFirst({ where: { id, deletedAt: null } });
  if (!cur) throw Err.notFound("training provider not found");
  const d = clean(input, true);
  const row = await prisma.trainingProvider.update({
    where: { id },
    data: { ...d, ...(d.name && d.name !== cur.name ? { slug: await freeSlug(d.name, id) } : {}), updatedAt: now() },
  });
  return view(row);
}

export async function remove(user: AuthUser, id: string) {
  if (!can(user, "catalog")) throw Err.forbidden();
  assertUuid(id, "training provider not found");
  const t = now();
  await prisma.trainingProvider.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: t, updatedAt: t } });
  // its courses simply show no provider any more
  await prisma.course.updateMany({ where: { providerId: id }, data: { providerId: null } });
  return { ok: true };
}
