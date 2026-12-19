import { beforeEach, describe, expect, it } from "vitest";
import { api } from "./harness/api";
import { createUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";
import { refuseRows } from "./harness/refuse-rows";
import { Prisma } from "@prisma/client";
import { newId, prisma } from "@/lib/db";

async function signedInAdmin() {
  const admin = await createUser({ role: "admin" });
  return { admin, token: (await tokensFor(admin)).accessToken };
}

/** the explicit user-admin events (rows the router writes for the request carry no `action`) */
async function events(action?: string) {
  const rows = await prisma.auditLog.findMany({ orderBy: { createdAt: "asc" } });
  return rows
    .map((r) => ({ ...r, meta: (r.metadata ?? {}) as Record<string, unknown> }))
    .filter((r) => typeof r.meta.action === "string" && (!action || r.meta.action === action));
}

// the database is emptied per file, not per test: start each test with no audit rows
beforeEach(async () => {
  await prisma.auditLog.deleteMany();
});

/** every audit row, as text */
async function allAuditText() {
  return JSON.stringify(await prisma.auditLog.findMany(), (_k, v) => (typeof v === "bigint" ? v.toString() : v));
}

describe("I1: each user-admin change writes one audit event with old and new values", () => {
  it("a role change", async () => {
    const { admin, token } = await signedInAdmin();
    const target = await createUser({ role: "user" });

    const res = await api("PATCH", `users/${target.id}/role`, { token, body: { role_slug: "instructor" } });
    expect(res.status).toBe(200);

    const rows = await events("role_change");
    expect(rows).toHaveLength(1);
    expect(rows[0].userId).toBe(admin.id);
    expect(rows[0].meta).toMatchObject({ target: target.id, old: { role: "user" }, new: { role: "instructor" } });
  });

  it("switching an account off and on", async () => {
    const { token } = await signedInAdmin();
    const target = await createUser();

    expect((await api("PATCH", `users/${target.id}/active`, { token, body: { active: false } })).status).toBe(200);
    expect((await api("PATCH", `users/${target.id}/active`, { token, body: { active: true } })).status).toBe(200);

    const rows = await events("active_change");
    expect(rows.map((r) => [r.meta.old, r.meta.new])).toEqual([
      [{ is_active: true }, { is_active: false }],
      [{ is_active: false }, { is_active: true }],
    ]);
  });

  it("setting a password, without the password or its hash", async () => {
    const { token } = await signedInAdmin();
    const target = await createUser();
    const before = await prisma.user.findUniqueOrThrow({ where: { id: target.id } });

    const password = "Admin-set-password-9";
    expect((await api("PATCH", `users/${target.id}/password`, { token, body: { password } })).status).toBe(200);

    const rows = await events("password_set");
    expect(rows).toHaveLength(1);
    expect(rows[0].meta).toMatchObject({ target: target.id });
    const after = await prisma.user.findUniqueOrThrow({ where: { id: target.id } });
    const everything = await allAuditText();
    for (const secret of [password, before.password, after.password]) expect(everything).not.toContain(secret);
  });

  it("deleting an account, without the erased personal details", async () => {
    const { token } = await signedInAdmin();
    const target = await createUser({ role: "instructor" });

    expect((await api("DELETE", `users/${target.id}`, { token })).status).toBe(200);

    const rows = await events("user_delete");
    expect(rows).toHaveLength(1);
    expect(rows[0].meta).toMatchObject({
      target: target.id,
      old: { role: "instructor", is_active: true, deleted: false },
      new: { role: "instructor", is_active: false, deleted: true },
    });
    expect(JSON.stringify(rows[0].meta)).not.toContain(target.email);
  });

  it("approving an instructor application for an existing account", async () => {
    const { token } = await signedInAdmin();
    const applicant = await createUser({ role: "user" });
    const app = await prisma.instructorApplication.create({
      data: { id: newId(), name: applicant.name, email: applicant.email, expertise: "Maths", bio: "I teach" },
    });

    const res = await api("POST", `v1/admin/instructor-applications/${app.id}`, { token, body: { action: "approve" } });
    expect(res.status).toBe(200);

    const rows = await events("instructor_approve");
    expect(rows).toHaveLength(1);
    expect(rows[0].meta).toMatchObject({ target: applicant.id, old: { role: "user" }, new: { role: "instructor" } });
  });

  it("approving an instructor application that creates a new account", async () => {
    const { token } = await signedInAdmin();
    const app = await prisma.instructorApplication.create({
      data: { id: newId(), name: "New Teacher", email: "new-teacher@example.test", expertise: "Maths", bio: "I teach" },
    });

    expect((await api("POST", `v1/admin/instructor-applications/${app.id}`, { token, body: { action: "approve" } })).status).toBe(200);

    const created = await prisma.user.findFirstOrThrow({ where: { email: "new-teacher@example.test" } });
    const rows = await events("instructor_approve");
    expect(rows).toHaveLength(1);
    expect(rows[0].meta).toMatchObject({ target: created.id, old: null, new: { role: "instructor" } });
  });
});

describe("I1: the change and its audit row are saved together or not at all", () => {
  it("when the audit row cannot be written, the role stays as it was", async () => {
    const { token } = await signedInAdmin();
    const target = await createUser({ role: "user" });

    await refuseRows("audit_logs", "INSERT", async () => {
      const res = await api("PATCH", `users/${target.id}/role`, { token, body: { role_slug: "admin" } });
      expect(res.status).toBe(500);
    });

    const after = await prisma.user.findUniqueOrThrow({ where: { id: target.id }, include: { role: true } });
    expect(after.role.slug).toBe("user");
  });

  it("when the account cannot be changed, no audit event is written", async () => {
    const { token } = await signedInAdmin();
    const target = await createUser();

    await refuseRows("users", "UPDATE", async () => {
      const res = await api("PATCH", `users/${target.id}/active`, { token, body: { active: false } });
      expect(res.status).toBe(500);
    });

    expect(await events("active_change")).toHaveLength(0);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).isActive).toBe(true);
  });
});

describe("I1: the router audits admin routes without v1", () => {
  it("a staff write under /api/users/... is recorded with its answer code", async () => {
    const { admin, token } = await signedInAdmin();
    const target = await createUser();

    expect((await api("PATCH", `users/${target.id}/password`, { token, body: { password: "short" } })).status).toBe(400);
    expect((await api("PATCH", `users/${target.id}/active`, { token, body: { active: false } })).status).toBe(200);

    const rows = await prisma.auditLog.findMany({ where: { userId: admin.id, metadata: { equals: Prisma.AnyNull } }, orderBy: { createdAt: "asc" } });
    expect(rows.map((r) => [r.method, r.path, Number(r.statusCode)])).toEqual([
      ["PATCH", `users/${target.id}/password`, 400],
      ["PATCH", `users/${target.id}/active`, 200],
    ]);
  });

  it("the audit page names the change and shows the old and new values", async () => {
    const { token } = await signedInAdmin();
    const target = await createUser({ role: "user" });
    await api("PATCH", `users/${target.id}/role`, { token, body: { role_slug: "editor" } });

    const res = await api("GET", "v1/admin/audit", { token });
    expect(res.status).toBe(200);
    const { data } = (await res.json()) as { data: { action: string; change: unknown }[] };
    expect(data.every((r) => r.action === "Changed a user's role")).toBe(true);
    expect(data.map((r) => r.change)).toContainEqual({
      action: "role_change",
      target: target.id,
      old: { role: "user" },
      new: { role: "editor" },
    });
  });

  it("sign-in routes stay out of the audit log", async () => {
    const { token } = await signedInAdmin();
    await api("POST", "auth/logout", { token, body: {} });
    expect(await prisma.auditLog.count()).toBe(0);
  });
});

describe("I2: an admin cannot change their own role, switch themself off or delete themself", () => {
  it("their own role → 409, and the role stays", async () => {
    const { admin, token } = await signedInAdmin();
    const res = await api("PATCH", `users/${admin.id}/role`, { token, body: { role_slug: "user" } });
    expect(res.status).toBe(409);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.id }, include: { role: true } })).role.slug).toBe("admin");
    expect(await events()).toHaveLength(0);
  });

  it("switching themself off → 409", async () => {
    const { admin, token } = await signedInAdmin();
    expect((await api("PATCH", `users/${admin.id}/active`, { token, body: { active: false } })).status).toBe(409);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).isActive).toBe(true);
  });

  it("deleting themself → 409", async () => {
    const { admin, token } = await signedInAdmin();
    expect((await api("DELETE", `users/${admin.id}`, { token })).status).toBe(409);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).deletedAt).toBeNull();
  });

  it("approving their own instructor application → 409", async () => {
    const { admin, token } = await signedInAdmin();
    const app = await prisma.instructorApplication.create({
      data: { id: newId(), name: admin.name, email: admin.email, expertise: "Maths", bio: "I teach" },
    });
    expect((await api("POST", `v1/admin/instructor-applications/${app.id}`, { token, body: { action: "approve" } })).status).toBe(409);
    expect((await prisma.instructorApplication.findUniqueOrThrow({ where: { id: app.id } })).status).toBe("pending");
  });
});

/** give another role the user-admin permission for the length of `fn` (as an owner could in the roles page) */
async function withUsersWrite(slug: "staff", fn: () => Promise<void>) {
  const role = await prisma.role.findUniqueOrThrow({ where: { slug } });
  const perm = await prisma.permission.findFirstOrThrow({ where: { key: "users.write" } });
  await prisma.rolePermission.create({ data: { roleId: role.id, permissionId: perm.id } });
  try {
    await fn();
  } finally {
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id, permissionId: perm.id } });
  }
}

/** wait until `n` other connections of this database are waiting for a lock (at most 10 s) */
async function untilWaitingOnLocks(n: number) {
  for (let i = 0; i < 100; i++) {
    const [{ waiting }] = await prisma.$queryRaw<{ waiting: number }[]>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
       WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (waiting >= n) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`fewer than ${n} requests reached the lock`);
}

describe("I2: no change may leave the platform without an active admin", () => {
  // admins from the tests above would count: each test here starts with every earlier account switched off
  beforeEach(async () => {
    await prisma.user.updateMany({ data: { isActive: false } });
  });

  it("demoting, switching off or deleting the only active admin → 409", async () => {
    const onlyAdmin = await createUser({ role: "admin" });
    await createUser({ role: "admin", isActive: false });
    const manager = await createUser({ role: "staff" });
    const token = (await tokensFor(manager)).accessToken;

    await withUsersWrite("staff", async () => {
      expect((await api("PATCH", `users/${onlyAdmin.id}/role`, { token, body: { role_slug: "editor" } })).status).toBe(409);
      expect((await api("PATCH", `users/${onlyAdmin.id}/active`, { token, body: { active: false } })).status).toBe(409);
    });
    const after = await prisma.user.findUniqueOrThrow({ where: { id: onlyAdmin.id }, include: { role: true } });
    expect([after.role.slug, after.isActive]).toEqual(["admin", true]);
    expect(await events()).toHaveLength(0);
  });

  it("with another active admin, the change goes through", async () => {
    const { token } = await signedInAdmin();
    const other = await createUser({ role: "admin" });
    expect((await api("PATCH", `users/${other.id}/role`, { token, body: { role_slug: "editor" } })).status).toBe(200);
  });

  it("two admins demoting each other at the same time: one admin is left", async () => {
    const a = await signedInAdmin();
    const b = await signedInAdmin();

    // both requests pass sign-in, then wait on the two rows this test holds; when the test lets go, they run at once
    let both!: Promise<number[]>;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id IN (${a.admin.id}::uuid, ${b.admin.id}::uuid) FOR UPDATE`;
      both = Promise.all([
        api("PATCH", `users/${b.admin.id}/role`, { token: a.token, body: { role_slug: "user" } }).then((r) => r.status),
        api("PATCH", `users/${a.admin.id}/role`, { token: b.token, body: { role_slug: "user" } }).then((r) => r.status),
      ]);
      await untilWaitingOnLocks(2);
    }, { timeout: 15_000 });
    const statuses = await both;

    expect(statuses.sort()).toEqual([200, 409]);
    const admins = await prisma.user.count({ where: { role: { slug: "admin" }, isActive: true, deletedAt: null } });
    expect(admins).toBe(1);
  });
});
