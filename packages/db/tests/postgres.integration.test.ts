import path from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, type DatabaseClient } from "../src/client.js";
import { seedIllustrativeRules } from "../src/scripts/seed-illustrative-rules.js";
import { auditLogs, auditResults, auditRuns, columnMappings, discountSkus, feeLines, feeRules, orderLines, shops, uploads, users } from "../src/schema/index.js";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(CURRENT_DIR, "../drizzle");
const DATABASE_URL = process.env["DATABASE_URL"];

async function expectPgErrorMatching(action: Promise<unknown>, pattern: RegExp): Promise<void> {
  try {
    await action;
    expect.fail(`Expected PostgreSQL error matching ${pattern}`);
  } catch (err: unknown) {
    const pgError = err as { message?: string; cause?: { message?: string } };
    const fullMessage = `${pgError.message ?? ""} ${pgError.cause?.message ?? ""}`;
    expect(fullMessage).toMatch(pattern);
  }
}

describe.runIf(Boolean(DATABASE_URL))("packages/db PostgreSQL integration", () => {
  let client: DatabaseClient;

  beforeAll(async () => {
    client = createDb(DATABASE_URL!);
    await client.pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
    await client.pool.query("DROP SCHEMA IF EXISTS drizzle CASCADE;");
    await migrate(client.db, { migrationsFolder: MIGRATIONS_DIR });
  });

  afterAll(async () => {
    if (client) await client.close();
  });

  it("enforces case-insensitive unique email, column_mappings uniqueness, and CHECK constraints", async () => {
    const [seller] = await client.db.insert(users).values({ name: "Seller 1", email: "Seller@Toko.id", role: "seller" }).returning();
    expect(seller).toBeDefined();

    await expect(
      client.db.insert(users).values({ name: "Seller 2", email: "seller@toko.id", role: "seller" }),
    ).rejects.toThrow();

    await expect(
      client.db.insert(users).values({ name: "Bad Role", email: "badrole@toko.id", role: "superadmin" }),
    ).rejects.toThrow();

    const [shop] = await client.db.insert(shops).values({ userId: seller!.id, platform: "shopee", category: "busana" }).returning();
    await expect(
      client.db.insert(shops).values({ userId: seller!.id, platform: "tokopedia", category: "kriya" }),
    ).rejects.toThrow();
    await client.db.insert(columnMappings).values({ shopId: shop!.id, format: "shopee_v1", mapping: { noPesanan: "No. Pesanan" } });
    await expect(
      client.db.insert(columnMappings).values({ shopId: shop!.id, format: "shopee_v1", mapping: { noPesanan: "Order ID" } }),
    ).rejects.toThrow();

    await expect(
      client.db.insert(uploads).values({ shopId: shop!.id, fileHash: "badstatus", status: "invalid_status" }),
    ).rejects.toThrow();
  });

  it("locks published fee_rules against UPDATE and DELETE via trigger while allowing draft edits", async () => {
    const [draft] = await client.db
      .insert(feeRules)
      .values({
        platform: "shopee",
        feeType: "administrasi",
        category: "busana",
        rate: "8.0000",
        validFrom: "2026-10-25",
        version: 1,
        sourceUrl: "https://example.com/v1",
      })
      .returning();

    await client.db.update(feeRules).set({ publishedAt: new Date("2026-10-25T00:00:00Z") }).where(eq(feeRules.id, draft!.id));

    await expectPgErrorMatching(
      client.db.update(feeRules).set({ rate: "9.0000" }).where(eq(feeRules.id, draft!.id)),
      /published/i,
    );

    await expectPgErrorMatching(
      client.db.delete(feeRules).where(eq(feeRules.id, draft!.id)),
      /published/i,
    );

    await expect(
      client.db.insert(feeRules).values({
        platform: "shopee",
        feeType: "administrasi",
        category: "busana",
        rate: "4.0000",
        validFrom: "2026-11-05",
        version: 1,
        sourceUrl: "https://example.com/dup",
      }),
    ).rejects.toThrow();
  });

  it("enforces fee_lines CHECK, audit_results uniqueness, RESTRICT on referenced rule, and CASCADE on upload and account deletion", async () => {
    const [user] = await client.db.insert(users).values({ name: "Cascade User", email: "cascade@toko.id", role: "seller" }).returning();
    const [shop] = await client.db.insert(shops).values({ userId: user!.id, platform: "shopee", category: "kriya" }).returning();
    await client.db.insert(discountSkus).values({ shopId: shop!.id, sku: "BJU-01", activeFrom: "2026-11-05" });
    const [logRow] = await client.db.insert(auditLogs).values({ userId: user!.id, action: "upload_created" }).returning();

    const [upload] = await client.db
      .insert(uploads)
      .values({ shopId: shop!.id, fileHash: "hash-abc", status: "parsed", unknownFeeColumns: ["Biaya Iklan"], duplicateOrderNumbers: ["ORD-1"] })
      .returning();

    const [order] = await client.db
      .insert(orderLines)
      .values({ uploadId: upload!.id, orderNo: "ORD-1", orderDate: "2026-11-05", productPrice: 85000, totalIncome: 80350, isDuplicate: true })
      .returning();
    expect(order!.sku).toBeNull();
    expect(order!.quantity).toBeNull();

    await expect(
      client.db.insert(feeLines).values({ orderLineId: order!.id, feeType: "administrasi", amount: null, isUnknownColumn: false }),
    ).rejects.toThrow();

    const [unknownFee] = await client.db
      .insert(feeLines)
      .values({ orderLineId: order!.id, feeType: "Biaya Iklan", amount: null, isUnknownColumn: true })
      .returning();

    const [draftRule] = await client.db
      .insert(feeRules)
      .values({ platform: "shopee", feeType: "proses_pesanan", category: "kriya", fixedAmount: 1250, validFrom: "2026-10-25", version: 1, sourceUrl: "https://example.com/r" })
      .returning();

    const [run] = await client.db
      .insert(auditRuns)
      .values({ uploadId: upload!.id, status: "completed", configSnapshot: { platform: "shopee", category: "kriya", discountSkus: [{ sku: "BJU-01", activeFrom: "2026-11-05" }] } })
      .returning();

    await expect(
      client.db.insert(auditResults).values({ runId: run!.id, orderLineId: order!.id, checkType: "   ", status: "sesuai" }),
    ).rejects.toThrow();

    await client.db.insert(auditResults).values({
      runId: run!.id,
      orderLineId: order!.id,
      checkType: "proses_pesanan",
      feeLineId: unknownFee!.id,
      ruleId: draftRule!.id,
      actual: 1250,
      expected: 1250,
      diff: 0,
      status: "sesuai",
    });

    await expect(
      client.db.insert(auditResults).values({ runId: run!.id, orderLineId: order!.id, checkType: "proses_pesanan", status: "sesuai" }),
    ).rejects.toThrow();

    // Even a draft rule cannot be deleted while referenced by audit_results (ON DELETE RESTRICT).
    await expect(client.db.delete(feeRules).where(eq(feeRules.id, draftRule!.id))).rejects.toThrow();

    // Deleting upload cascades order_lines, fee_lines, audit_runs, and audit_results.
    await client.db.delete(uploads).where(eq(uploads.id, upload!.id));
    expect(await client.db.select().from(orderLines).where(eq(orderLines.uploadId, upload!.id))).toHaveLength(0);
    expect(await client.db.select().from(auditResults).where(eq(auditResults.runId, run!.id))).toHaveLength(0);

    // Deleting user account cascades shops/discount_skus and sets audit_logs.user_id to NULL.
    await client.db.delete(users).where(eq(users.id, user!.id));
    expect(await client.db.select().from(shops).where(eq(shops.userId, user!.id))).toHaveLength(0);
    const [remainingLog] = await client.db.select().from(auditLogs).where(eq(auditLogs.id, logRow!.id));
    expect(remainingLog?.userId).toBeNull();
  });

  it("rejects illustrative seed without ALLOW_ILLUSTRATIVE_RULES=true and stays idempotent when enabled", async () => {
    await expect(seedIllustrativeRules(DATABASE_URL!, { ALLOW_ILLUSTRATIVE_RULES: "false" })).rejects.toThrow(/ALLOW_ILLUSTRATIVE_RULES=true/);

    const first = await seedIllustrativeRules(DATABASE_URL!, { ALLOW_ILLUSTRATIVE_RULES: "true" });
    expect(first.insertedCount).toBe(3);
    expect(first.skippedCount).toBe(0);

    const second = await seedIllustrativeRules(DATABASE_URL!, { ALLOW_ILLUSTRATIVE_RULES: "true" });
    expect(second.insertedCount).toBe(0);
    expect(second.skippedCount).toBe(3);
  });
});
