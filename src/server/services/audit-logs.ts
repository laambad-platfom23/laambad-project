/** Audit log list (admin). (moved from misc.ts) */
import { prisma } from "@/lib/db";
import { ser } from "@/server/serialize";

export async function listAuditLogs(page = 1, pageSize = 50) {
  const take = Math.min(Math.max(pageSize, 1), 100);
  const skip = (Math.max(page, 1) - 1) * take;
  const [total, rows] = await Promise.all([
    prisma.auditLog.count(),
    prisma.auditLog.findMany({
      skip,
      take,
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return {
    data: ser(
      rows.map((a) => ({
        id: a.id,
        method: a.method,
        path: a.path,
        status_code: Number(a.statusCode),
        user_id: a.userId,
        role_slug: a.roleSlug,
        created_at: a.createdAt?.toISOString(),
      }))
    ),
    total,
    page: Math.max(page, 1),
  };
}
