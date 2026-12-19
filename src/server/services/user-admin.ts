/** Admin user management: list, view, change role, (de)activate, set a password. (moved from misc.ts) */
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { prisma, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { Prisma } from "@prisma/client";
import type { AuthUser } from "@/lib/auth/request";
import { LOCKED_TX, lockUser, signOutEverywhere } from "@/server/sessions";
import { writeUserAdminEvent } from "@/server/services/audit-logs";

export async function listUsers(page = 1, pageSize = 20, opts: { q?: string; role?: string } = {}) {
  const take = Math.min(Math.max(pageSize, 1), 100);
  const skip = (Math.max(page, 1) - 1) * take;
  const q = (opts.q ?? "").trim().slice(0, 100);
  // UI role "student" = stored slug "user"
  const roleSlug = opts.role === "student" ? "user" : opts.role;
  const where = {
    deletedAt: null,
    ...(roleSlug && ["admin", "instructor", "editor", "staff", "user"].includes(roleSlug) ? { role: { slug: roleSlug } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
            { username: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take,
      include: { role: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return {
    data: rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      username: u.username,
      phone: u.phone,
      avatar_url: u.avatarUrl,
      is_active: u.isActive,
      // A44: why the account is off (e.g. the instructor 3-month rule) and since when
      deactivated_reason: u.isActive ? null : u.deactivatedReason,
      deactivated_at: u.isActive ? null : u.deactivatedAt?.toISOString() ?? null,
      role: u.role.slug,
      role_slug: u.role.slug,
      created_at: u.createdAt?.toISOString(),
      updated_at: u.updatedAt?.toISOString(),
    })),
    total,
    page: Math.max(page, 1),
  };
}

export async function getUser(id: string) {
  const u = await prisma.user.findFirst({
    where: { id, deletedAt: null },
    include: { role: true },
  });
  if (!u) throw Err.notFound("user not found");
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    username: u.username,
    phone: u.phone,
    avatar_url: u.avatarUrl,
    is_active: u.isActive,
    deactivated_reason: u.isActive ? null : u.deactivatedReason,
    deactivated_at: u.isActive ? null : u.deactivatedAt?.toISOString() ?? null,
    role: u.role.slug,
    role_slug: u.role.slug,
  };
}

/** I1: who asks for a user-admin change, and the request it came with (for the audit row). */
export type AdminRequest = {
  actor: AuthUser;
  method: string;
  path: string;
  meta?: { ip: string; userAgent: string };
};

function eventOf(r: AdminRequest) {
  return { actor: r.actor, method: r.method, path: r.path, meta: r.meta };
}

/** I2: a fixed key for the transaction lock that lets one user-admin change run at a time */
const USER_ADMIN_LOCK = 7_101_102;

/**
 * The target's state at the start of the change, read under its row lock. First the user-admin lock: two
 * changes run one after another, so two admins demoting each other cannot both see the other as still an
 * admin (I2). It is taken before the row lock, so every change locks in the same order.
 */
export async function lockedTarget(tx: Prisma.TransactionClient, id: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${USER_ADMIN_LOCK})`;
  await lockUser(tx, id);
  const u = await tx.user.findFirst({ where: { id, deletedAt: null }, include: { role: true } });
  if (!u) throw Err.notFound("user not found");
  return u;
}

type Target = Awaited<ReturnType<typeof lockedTarget>>;

/**
 * I2: refuse (409) a change by an admin to their own role, a switch-off or delete of their own account, and
 * any change that would leave no active admin. `after` is the account's role and state if the change went
 * through. Call it after lockedTarget, in the same transaction.
 */
export async function guardAdminChange(
  tx: Prisma.TransactionClient,
  actor: Pick<AuthUser, "user_id">,
  target: Target,
  change: "role" | "active" | "delete",
  after: { role: string; active: boolean },
) {
  if (target.id === actor.user_id) {
    if (change === "role") throw Err.conflict("own_account", "You cannot change your own role. Ask another admin.");
    if (change === "delete") throw Err.conflict("own_account", "You cannot delete your own account.");
    if (!after.active) throw Err.conflict("own_account", "You cannot switch off your own account.");
  }
  const isActiveAdmin = target.role.slug === "admin" && target.isActive;
  if (isActiveAdmin && !(after.role === "admin" && after.active)) {
    const others = await tx.user.count({
      where: { id: { not: target.id }, role: { slug: "admin" }, isActive: true, deletedAt: null },
    });
    if (others === 0) throw Err.conflict("last_admin", "This is the only active admin. Make another account an admin first.");
  }
}

export async function updateUserRole(r: AdminRequest, id: string, roleSlugIn: string) {
  // the page says "student" for the stored slug "user"; A82: editor and staff are team roles
  const roleSlug = String(roleSlugIn ?? "").trim().toLowerCase() === "student" ? "user" : String(roleSlugIn ?? "").trim().toLowerCase();
  if (!["admin", "instructor", "editor", "staff", "user"].includes(roleSlug)) throw Err.invalidInput("unknown role");
  const role = await prisma.role.findFirst({ where: { slug: roleSlug, deletedAt: null } });
  if (!role) throw Err.notFound("role not found");
  // B2/B3: a role change signs the user out everywhere: no refresh token renews the old role, and access
  // tokens issued before get 401 on their next request
  await prisma.$transaction(async (tx) => {
    const before = await lockedTarget(tx, id);
    await guardAdminChange(tx, r.actor, before, "role", { role: roleSlug, active: before.isActive });
    await tx.user.update({ where: { id }, data: { roleId: role.id, updatedAt: now() } });
    await signOutEverywhere(tx, id);
    await writeUserAdminEvent(tx, {
      ...eventOf(r),
      target: id,
      action: "role_change",
      old: { role: before.role.slug },
      new: { role: roleSlug },
    });
  }, LOCKED_TX);
  return getUser(id);
}

export async function setUserActive(r: AdminRequest, id: string, active: boolean) {
  const t = now();
  await prisma.$transaction(async (tx) => {
    const before = await lockedTarget(tx, id);
    await guardAdminChange(tx, r.actor, before, "active", { role: before.role.slug, active });
    await tx.user.update({
      where: { id },
      data: active
        ? // A44: switched back on — the instructor activity rule starts a fresh 3 months
          { isActive: true, deactivatedReason: null, deactivatedAt: null, activityClockFrom: t, updatedAt: t }
        : { isActive: false, deactivatedReason: "admin", deactivatedAt: t, updatedAt: t },
    });
    // B3: either way the account is signed out everywhere, so no token from before a switch-off works after a
    // reactivation (B1: sessions are ended, not deleted, so an old device's refresh is not counted as reuse)
    await signOutEverywhere(tx, id);
    await writeUserAdminEvent(tx, {
      ...eventOf(r),
      target: id,
      action: "active_change",
      old: { is_active: before.isActive },
      new: { is_active: active },
    });
  }, LOCKED_TX);
  return getUser(id);
}

/**
 * A44 — the admin deletes a user for good. The person can no longer sign in and their personal details are
 * erased (name, e-mail, phone, photo, passwords, passkeys, Google link, browser notifications, WhatsApp);
 * payments, orders, enrolments and earnings stay in the books (accounting), under "Deleted user".
 * The e-mail address becomes free, so the same person could sign up again as a new account.
 */
export async function deleteUser(r: AdminRequest, id: string) {
  const t = now();
  const hash = await bcrypt.hash(randomBytes(24).toString("hex"), 10);
  // the user row first, then the sessions: the same lock order as refresh (B1), so the two cannot deadlock
  await prisma.$transaction(async (tx) => {
    const before = await lockedTarget(tx, id);
    await guardAdminChange(tx, r.actor, before, "delete", { role: before.role.slug, active: false });
    await tx.userPasskey.deleteMany({ where: { userId: id } });
    await tx.pushSubscription.deleteMany({ where: { userId: id } });
    await tx.googleConnection.deleteMany({ where: { userId: id } });
    await tx.user.update({
      where: { id },
      data: {
        name: "Deleted user",
        email: `deleted-${id}@deleted.laambad.invalid`,
        username: null,
        phone: null,
        address: null,
        avatarUrl: null,
        headline: null,
        bio: null,
        qualifications: null,
        coverUrl: null,
        whatsappPhone: null,
        whatsappConsentAt: null,
        password: hash,
        passwordScheme: "bcrypt",
        legacyPasswordHash: null,
        isActive: false,
        deactivatedReason: "deleted",
        deactivatedAt: t,
        deletedAt: t,
        updatedAt: t,
        // B3: access tokens issued before stop working at once
        tokenVersion: { increment: 1 },
      },
    });
    await tx.session.deleteMany({ where: { userId: id } });
    // I1: the erased personal details are not copied into the audit row
    await writeUserAdminEvent(tx, {
      ...eventOf(r),
      target: id,
      action: "user_delete",
      old: { role: before.role.slug, is_active: before.isActive, deleted: false },
      new: { role: before.role.slug, is_active: false, deleted: true },
    });
  }, LOCKED_TX);
  return { ok: true };
}

/**
 * Admin: give a user (e.g. a migrated instructor who no longer knows their WordPress password) a new
 * password. Replaces the legacy WordPress hash with bcrypt and signs the user out everywhere.
 */
export async function setUserPassword(r: AdminRequest, id: string, password: unknown) {
  if (typeof password !== "string" || password.length < 8) throw Err.weakPassword();
  if (password.length > 200) throw Err.invalidInput("password is too long");
  const hash = await bcrypt.hash(password, 12);
  // B1: sessions are ended, not deleted, so an old token is refused without counting as reuse
  await prisma.$transaction(async (tx) => {
    const before = await lockedTarget(tx, id);
    await tx.user.update({
      where: { id },
      data: { password: hash, passwordScheme: "bcrypt", legacyPasswordHash: null, mustResetPassword: false, updatedAt: now() },
    });
    await signOutEverywhere(tx, id);
    // I1: what kind of sign-in the account had, never the password or a hash
    await writeUserAdminEvent(tx, {
      ...eventOf(r),
      target: id,
      action: "password_set",
      old: { scheme: before.passwordScheme, must_reset: before.mustResetPassword },
      new: { scheme: "bcrypt", must_reset: false },
    });
  }, LOCKED_TX);
  return getUser(id);
}
