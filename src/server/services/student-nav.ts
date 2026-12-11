/**
 * Student sidebar: "My diplomas", "My learning paths" and "Books" are shown only to students who have one —
 * a diploma bought (or waiting for approval), a book bought / waiting / opened, a learning path with at least
 * one course they can open.
 */
import { prisma } from "@/lib/db";
import type { AuthUser } from "@/lib/auth/request";

export async function myNav(user: AuthUser) {
  const [diplomas, bookOrders, booksOpened, paths, mentorship] = await Promise.all([
    prisma.bundleOrder.count({ where: { userId: user.user_id, status: { in: ["paid", "pending"] } } }),
    prisma.bookOrder.count({ where: { userId: user.user_id, status: { in: ["paid", "pending"] }, book: { deletedAt: null } } }),
    prisma.bookProgress.count({ where: { userId: user.user_id, book: { deletedAt: null, status: "published" } } }),
    prisma.$queryRaw<{ n: number }[]>`
      SELECT count(DISTINCT p.id)::int AS n
      FROM learning_paths p
      JOIN learning_path_courses pc ON pc.path_id = p.id
      JOIN enrollments e ON e.course_id = pc.course_id AND e.user_id = ${user.user_id}::uuid AND e.deleted_at IS NULL
      WHERE p.deleted_at IS NULL AND p.status = 'published'
        AND lower(e.status) IN ('active','completed') AND lower(e.payment_status) IN ('paid','not_required','free')`,
    // A83: My Learning → Mentorship (any registration that was not declined)
    prisma.mentorshipRegistration.count({ where: { userId: user.user_id, status: { not: "declined" }, program: { deletedAt: null } } }),
  ]);
  return { diplomas, books: bookOrders + booksOpened, paths: paths[0]?.n ?? 0, mentorship };
}
