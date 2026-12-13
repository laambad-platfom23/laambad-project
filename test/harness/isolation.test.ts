import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";

// Tests the harness itself, so it looks at the database directly. Other files create users; this one
// must still start from an empty database holding only the seeded roles.
describe("K1: every test file starts from an empty database", () => {
  it("holds no users, and the five roles with their permission keys", async () => {
    expect(await prisma.user.count()).toBe(0);
    const roles = await prisma.role.findMany({ include: { permissions: { include: { permission: true } } } });
    const keys = Object.fromEntries(roles.map((r) => [r.slug, r.permissions.map((p) => p.permission.key).sort()]));
    expect(Object.keys(keys).sort()).toEqual(["admin", "editor", "instructor", "staff", "user"]);
    expect(keys.editor).toEqual(["courses.manage", "courses.read", "files.upload", "notifications.read", "research.read"]);
    expect(keys.staff).toEqual(["courses.read", "files.upload", "notifications.read", "research.read"]);
    expect(keys.admin).toHaveLength(10);
  });
});
