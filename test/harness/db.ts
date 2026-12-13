/** K1 — empty the test database between test files and seed the roles every user needs. */
import { prisma } from "@/lib/db";
import { assertLocalDatabaseUrl } from "./db-guard.mjs";
import { seedRoles } from "./fixtures";

export async function resetDatabase() {
  // checked again right before the only destructive statement in the harness
  assertLocalDatabaseUrl(process.env.DATABASE_URL);
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (rows.length) {
    const list = rows.map((r) => `"public"."${r.tablename.replace(/"/g, '""')}"`).join(", ");
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
  }
  await seedRoles();
}
