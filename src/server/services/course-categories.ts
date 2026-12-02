/** Course categories (admin). (moved from misc.ts) */
import { prisma, newId, now } from "@/lib/db";
import { ser, toSlug } from "@/server/serialize";

export async function listCourseCategories() {
  const rows = await prisma.courseCategory.findMany({
    where: { deletedAt: null },
    orderBy: { sortOrder: "asc" },
  });
  return ser(
    rows.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      sort_order: Number(c.sortOrder),
      created_at: c.createdAt?.toISOString(),
      updated_at: c.updatedAt?.toISOString(),
    }))
  );
}

export async function createCourseCategory(input: {
  name: string;
  slug?: string;
  sort_order?: number;
}) {
  const t = now();
  const slug = (input.slug || toSlug(input.name)).trim();
  const row = await prisma.courseCategory.create({
    data: {
      id: newId(),
      name: input.name.trim(),
      slug,
      sortOrder: BigInt(input.sort_order ?? 0),
      createdAt: t,
      updatedAt: t,
    },
  });
  return ser({
    id: row.id,
    name: row.name,
    slug: row.slug,
    sort_order: Number(row.sortOrder),
  });
}

export async function updateCourseCategory(
  id: string,
  input: { name?: string; slug?: string; sort_order?: number }
) {
  const row = await prisma.courseCategory.update({
    where: { id },
    data: {
      name: input.name?.trim(),
      slug: input.slug?.trim(),
      sortOrder: input.sort_order === undefined ? undefined : BigInt(input.sort_order),
      updatedAt: now(),
    },
  });
  return ser({
    id: row.id,
    name: row.name,
    slug: row.slug,
    sort_order: Number(row.sortOrder),
  });
}

export async function deleteCourseCategory(id: string) {
  await prisma.courseCategory.update({
    where: { id },
    data: { deletedAt: now(), updatedAt: now() },
  });
}
