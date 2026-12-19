/** Audit log list (admin) (moved from misc.ts), and I1's user-admin event writer. */
import type { Prisma } from "@prisma/client";
import { prisma, newId, type Db } from "@/lib/db";
import type { AuthUser } from "@/lib/auth/request";
import { ser } from "@/server/serialize";

/** What an admin did to a user account. Ticket 14 adds the second-factor reset. */
export type UserAdminAction =
  | "role_change"
  | "active_change"
  | "password_set"
  | "user_delete"
  | "instructor_approve"
  | "second_factor_reset";

type Values = Record<string, string | number | boolean | null>;

/** I1: who asks for a user-admin change, and the request it came with (for the audit row). */
export type AdminRequest = {
  actor: Pick<AuthUser, "user_id" | "role">;
  method: string;
  path: string;
  meta?: { ip: string; userAgent: string };
};

export type UserAdminEvent = AdminRequest & {
  /** the account that was changed */
  target: string;
  action: UserAdminAction;
  old: Values | null;
  new: Values | null;
};

/** a value name that could carry a secret: never written to an audit row */
const SECRET_KEY = /pass|hash|secret|token|otp|code/i;

function checkNoSecrets(values: Values | null) {
  for (const key of Object.keys(values ?? {})) {
    if (SECRET_KEY.test(key)) throw new Error(`audit: "${key}" may hold a secret and is never written to audit_logs`);
  }
}

/**
 * I1: one audit row for one user-admin change, with who did it, to whom, and the old and new values.
 * Call it with the transaction that makes the change, so the row and the change are saved together or
 * not at all. The values never hold a password or hash: a key that looks like one is refused.
 */
export async function writeUserAdminEvent(db: Db, e: UserAdminEvent) {
  checkNoSecrets(e.old);
  checkNoSecrets(e.new);
  await db.auditLog.create({
    data: {
      id: newId(),
      createdAt: new Date(),
      userId: e.actor.user_id,
      roleSlug: e.actor.role,
      method: e.method,
      path: e.path.slice(0, 512),
      statusCode: BigInt(200),
      clientIp: e.meta?.ip.slice(0, 128) || null,
      userAgent: e.meta?.userAgent.slice(0, 512) || null,
      metadata: { action: e.action, target: e.target, old: e.old, new: e.new } as Prisma.InputJsonObject,
    },
  });
}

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
