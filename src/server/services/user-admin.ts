/** Admin user management: list, view, change role, (de)activate, set a password. (moved from misc.ts) */
import bcrypt from "bcryptjs";
import { prisma, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";

export async function listUsers(page = 1, pageSize = 20, opts: { q?: string; role?: string } = {}) {
  const take = Math.min(Math.max(pageSize, 1), 100);
  const skip = (Math.max(page, 1) - 1) * take;
  const q = (opts.q ?? "").trim().slice(0, 100);
  // UI role "student" = stored slug "user"
  const roleSlug = opts.role === "student" ? "user" : opts.role;
  const where = {
    deletedAt: null,
    ...(roleSlug && ["admin", "instructor", "user"].includes(roleSlug) ? { role: { slug: roleSlug } } : {}),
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
    role: u.role.slug,
    role_slug: u.role.slug,
  };
}

export async function updateUserRole(id: string, roleSlug: string) {
  const role = await prisma.role.findFirst({ where: { slug: roleSlug, deletedAt: null } });
  if (!role) throw Err.notFound("role not found");
  await prisma.user.update({ where: { id }, data: { roleId: role.id, updatedAt: now() } });
  return getUser(id);
}

export async function setUserActive(id: string, active: boolean) {
  await prisma.user.update({ where: { id }, data: { isActive: active, updatedAt: now() } });
  return getUser(id);
}

/**
 * Admin: give a user (e.g. a migrated instructor who no longer knows their WordPress password) a new
 * password. Replaces the legacy WordPress hash with bcrypt and signs the user out everywhere.
 */
export async function setUserPassword(id: string, password: unknown) {
  if (typeof password !== "string" || password.length < 8) throw Err.weakPassword();
  if (password.length > 200) throw Err.invalidInput("password is too long");
  const user = await prisma.user.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
  if (!user) throw Err.notFound("user not found");
  const hash = await bcrypt.hash(password, 12);
  await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: { password: hash, passwordScheme: "bcrypt", legacyPasswordHash: null, mustResetPassword: false, updatedAt: now() },
    }),
    prisma.session.deleteMany({ where: { userId: id } }),
  ]);
  return getUser(id);
}
