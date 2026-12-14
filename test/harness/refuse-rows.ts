/**
 * F1–F3 — makes the database refuse writes to one table while `fn` runs: a stand-in for a failure in the
 * middle of a checkout or a settle (the database goes away, a constraint fails). A trigger in this
 * worktree's own test database; it is dropped again whatever `fn` does.
 */
import { prisma } from "@/lib/db";

export async function refuseRows(table: string, on: "INSERT" | "UPDATE", fn: () => Promise<void>) {
  if (!/^[a-z_]+$/.test(table)) throw new Error(`refuseRows: bad table name ${table}`);
  await prisma.$executeRawUnsafe(`
    CREATE OR REPLACE FUNCTION test_refuse_row() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'test: % on % refused', TG_OP, TG_TABLE_NAME; END $$`);
  await prisma.$executeRawUnsafe(`CREATE TRIGGER test_refuse_row BEFORE ${on} ON ${table} FOR EACH ROW EXECUTE FUNCTION test_refuse_row()`);
  try {
    await fn();
  } finally {
    await prisma.$executeRawUnsafe(`DROP TRIGGER test_refuse_row ON ${table}`);
    await prisma.$executeRawUnsafe(`DROP FUNCTION test_refuse_row()`);
  }
}
