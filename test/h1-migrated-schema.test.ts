import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { createUser } from "./harness/fixtures";

/**
 * H1: the test database is built with `prisma migrate deploy` from prisma/migrations (0_baseline = the live
 * schema), not with `db push` from schema.prisma. So the rules schema.prisma cannot express — partial
 * indexes, CHECK constraints — hold in tests exactly as on live.
 */
describe("H1: the test database has the live schema", () => {
  it("is built by Prisma Migrate: 0_baseline is recorded as applied", async () => {
    const rows = await prisma.$queryRaw<{ migration_name: string }[]>`
      SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;

    expect(rows.map((r) => r.migration_name)).toContain("0_baseline");
  });

  it("refuses a second refund for the same payment (partial unique index wallet_transactions_refund_once)", async () => {
    const user = await createUser();
    const paymentId = randomUUID();
    const insertWalletEntry = (kind: string) => prisma.$executeRaw`
      INSERT INTO wallet_transactions (id, user_id, amount, kind, payment_id)
      VALUES (${randomUUID()}::uuid, ${user.id}::uuid, 10, ${kind}, ${paymentId}::uuid)`;

    await insertWalletEntry("refund");

    // 23505 = unique_violation on payment_id
    await expect(insertWalletEntry("refund")).rejects.toMatchObject({
      meta: { code: "23505", message: expect.stringContaining("(payment_id)") },
    });
    // the index only covers refunds: another kind of entry for the same payment is allowed
    await expect(insertWalletEntry("credit")).resolves.toBe(1);
  });

  it("refuses a notify channel other than email / whatsapp / both (CHECK users_notify_channel_chk)", async () => {
    const user = await createUser();

    await expect(
      prisma.$executeRaw`UPDATE users SET notify_channel = 'sms' WHERE id = ${user.id}::uuid`,
    ).rejects.toThrow(/users_notify_channel_chk/);
  });

  it("has the A48 message log, reachable through the Prisma client", async () => {
    const user = await createUser();

    await prisma.messageLog.create({
      data: { id: randomUUID(), userId: user.id, channel: "whatsapp", template: "login_code" },
    });

    expect(await prisma.messageLog.count({ where: { userId: user.id } })).toBe(1);
  });
});
