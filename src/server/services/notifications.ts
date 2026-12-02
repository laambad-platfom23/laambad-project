/** In-app notifications: list, page, unread count, mark read. (moved from misc.ts) */
import { prisma, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { ser } from "@/server/serialize";

type NotificationRow = Awaited<ReturnType<typeof prisma.notification.findMany>>[number];
const notificationView = (n: NotificationRow) => ({
  id: n.id,
  type: n.type,
  title: n.title,
  body: n.body,
  meta: n.meta,
  read_at: n.readAt?.toISOString() ?? null,
  created_at: n.createdAt?.toISOString(),
});

export async function listNotifications(userId: string) {
  const rows = await prisma.notification.findMany({
    where: { userId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return ser(rows.map(notificationView));
}

/** Phase 2: the notifications page — newest first, 12 per page, optionally only the unread ones. */
export async function pagedNotifications(userId: string, opts: { page: number; pageSize: number; unreadOnly: boolean }) {
  const page = Math.max(1, Math.floor(opts.page) || 1);
  const size = Math.min(50, Math.max(1, Math.floor(opts.pageSize) || 12));
  const where = { userId, deletedAt: null, ...(opts.unreadOnly ? { readAt: null } : {}) };
  const [rows, total, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * size, take: size }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, deletedAt: null, readAt: null } }),
  ]);
  return { data: ser(rows.map(notificationView)), total, page, page_size: size, unread };
}

/** The bell in the dashboard header. */
export async function unreadNotificationCount(userId: string) {
  return { unread: await prisma.notification.count({ where: { userId, deletedAt: null, readAt: null } }) };
}

export async function markNotificationRead(userId: string, id: string) {
  const n = await prisma.notification.findFirst({ where: { id, userId, deletedAt: null } });
  if (!n) throw Err.notFound("notification not found");
  await prisma.notification.update({
    where: { id },
    data: { readAt: now(), updatedAt: now() },
  });
}

export async function markAllNotificationsRead(userId: string) {
  await prisma.notification.updateMany({
    where: { userId, readAt: null, deletedAt: null },
    data: { readAt: now(), updatedAt: now() },
  });
}
