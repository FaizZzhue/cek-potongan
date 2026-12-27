import { access, copyFile, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, auditResults, auditRuns, createDb, discountSkus, feeLines, feeRules, orderLines, shops, uploads, users, type DatabaseClient } from "@cek-potongan/db";
import { cleanupExpiredTempFiles, enqueueParseUpload, enqueueRunAudit, executeParseUploadJob, executeRunAuditJob, startWorker, type SafeLogEntry } from "../../src/index.js";
import { loadExpectedAnswers, loadTestRules } from "../../../../packages/audit-engine/tests/helpers/testdata-loader.js";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DOCS_DIR = path.resolve(CURRENT_DIR, "../../../../docs");
const MIGRATIONS_DIR = path.resolve(CURRENT_DIR, "../../../../packages/db/drizzle");
const DATABASE_URL = process.env["DATABASE_URL"];

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function waitForCondition(check: () => Promise<boolean>, timeoutMs = 15000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Timed out waiting for worker condition");
}

async function seedRulesAndSkusFromCsv(db: DatabaseClient["db"], shopId: string, platform: string, category: string, csvFile: string): Promise<void> {
  const csvRules = await loadTestRules(path.join(DOCS_DIR, csvFile));
  const publishedAt = new Date("2026-10-25T00:00:00Z");

  for (const r of csvRules) {
    if (r.jenis === "sku_terdaftar_diskon") {
      await db.insert(discountSkus).values({ shopId, sku: r.kunci, activeFrom: r.berlakuMulai }).onConflictDoNothing();
      continue;
    }
    const isFixed = r.jenis.endsWith("_rupiah");
    await db
      .insert(feeRules)
      .values({
        platform,
        feeType: r.jenis,
        category,
        rate: isFixed ? null : Number(r.nilai).toFixed(4),
        fixedAmount: isFixed ? Number.parseInt(r.nilai, 10) : null,
        validFrom: r.berlakuMulai,
        version: 1,
        sourceUrl: "https://example.com/test-rule",
        publishedAt,
      })
      .onConflictDoNothing();
  }
}

describe.runIf(Boolean(DATABASE_URL))("apps/worker pg-boss PostgreSQL integration", () => {
  let client: DatabaseClient;
  let tempDir: string;

  beforeAll(async () => {
    client = createDb(DATABASE_URL!);
    tempDir = await mkdtemp(path.join(os.tmpdir(), "cek-potongan-worker-"));
    await client.pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
    await client.pool.query("DROP SCHEMA IF EXISTS drizzle CASCADE;");
    await client.pool.query("DROP SCHEMA IF EXISTS pgboss CASCADE;");
    await migrate(client.db, { migrationsFolder: MIGRATIONS_DIR });
  });

  afterAll(async () => {
    if (client) await client.close();
    if (tempDir) await rm(tempDir, { recursive: true, force: true });
  });

  it("runs data uji 1 & 2 end-to-end via pg-boss matching 606/606 rows, stays idempotent on replay even after file deletion, and cleans up on account delete", async () => {
    const logs: SafeLogEntry[] = [];
    const worker = await startWorker({
      connectionString: DATABASE_URL!,
      db: client.db,
      tempDir,
      logger: { log: (e) => logs.push(e) },
      autoEnqueueAudit: false,
      pollingIntervalSeconds: 0.5,
    });

    try {
      const [user] = await client.db.insert(users).values({ name: "Worker 1", email: "worker1@toko.id", role: "seller" }).returning();
      const [user2] = await client.db.insert(users).values({ name: "Worker 2", email: "worker2@toko.id", role: "seller" }).returning();
      const [logRow] = await client.db.insert(auditLogs).values({ userId: user!.id, action: "test_start" }).returning();

      // Dataset 1
      const [shop1] = await client.db.insert(shops).values({ userId: user!.id, platform: "shopee", category: "busana_uji1" }).returning();
      await seedRulesAndSkusFromCsv(client.db, shop1!.id, "shopee", "busana_uji1", "aturan_uji.csv");

      const [upload1] = await client.db.insert(uploads).values({ shopId: shop1!.id, fileHash: "uji1-hash", status: "uploaded" }).returning();
      const file1 = path.join(tempDir, `${upload1!.id}.xlsx`);
      await copyFile(path.join(DOCS_DIR, "Income_sintetis_shopee.xlsx"), file1);

      await enqueueParseUpload(worker.boss, { uploadId: upload1!.id, filePath: file1, fileName: "Income_sintetis_shopee.xlsx" });
      await waitForCondition(async () => {
        const [u] = await client.db.select({ status: uploads.status }).from(uploads).where(eq(uploads.id, upload1!.id));
        return u?.status === "parsed";
      });
      expect(await fileExists(file1)).toBe(false);

      const [run1] = await client.db
        .insert(auditRuns)
        .values({ uploadId: upload1!.id, status: "queued", configSnapshot: { platform: "shopee", category: "busana_uji1", discountSkus: [] } })
        .returning();
      await enqueueRunAudit(worker.boss, { auditRunId: run1!.id });
      await waitForCondition(async () => {
        const [r] = await client.db.select({ status: auditRuns.status }).from(auditRuns).where(eq(auditRuns.id, run1!.id));
        return r?.status === "completed";
      });

      const expected1 = await loadExpectedAnswers(path.join(DOCS_DIR, "kunci_jawaban.csv"));
      const dbResults1 = await client.db
        .select({
          noPesanan: orderLines.orderNo,
          pemeriksaan: auditResults.checkType,
          status: auditResults.status,
          alasan: auditResults.reason,
          aktual: auditResults.actual,
          seharusnya: auditResults.expected,
          selisih: auditResults.diff,
          ruleId: auditResults.ruleId,
        })
        .from(auditResults)
        .innerJoin(orderLines, eq(auditResults.orderLineId, orderLines.id))
        .where(eq(auditResults.runId, run1!.id));

      expect(dbResults1).toHaveLength(606);
      const sortKey = (x: { noPesanan: string; pemeriksaan: string }) => `${x.noPesanan}|${x.pemeriksaan}`;
      const actualSorted1 = [...dbResults1]
        .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
        .map(({ ruleId: _ruleId, ...rest }) => rest);
      const expectedSorted1 = [...expected1].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
      expect(actualSorted1).toEqual(expectedSorted1);

      for (const row of dbResults1) {
        if (row.pemeriksaan === "administrasi" || row.pemeriksaan === "proses_pesanan") expect(row.ruleId).not.toBeNull();
        if (row.pemeriksaan === "total" || row.pemeriksaan === "layanan_program") expect(row.ruleId).toBeNull();
      }

      // Replay parse-upload AFTER audit completed and AFTER temp file deleted -> stays parsed & 606 audit_results intact.
      const replayParse = await executeParseUploadJob(
        { db: client.db, tempDir, logger: { log: (e) => logs.push(e) } },
        { uploadId: upload1!.id, filePath: file1, fileName: "Income_sintetis_shopee.xlsx" },
      );
      expect(replayParse.outcome).toBe("skipped");
      const [afterReplayUpload] = await client.db.select({ status: uploads.status }).from(uploads).where(eq(uploads.id, upload1!.id));
      expect(afterReplayUpload?.status).toBe("parsed");
      expect(await client.db.select({ id: auditResults.id }).from(auditResults).where(eq(auditResults.runId, run1!.id))).toHaveLength(606);

      // Replay run-audit on completed run -> stays 606.
      const replayAudit = await executeRunAuditJob({ db: client.db, tempDir, logger: { log: (e) => logs.push(e) } }, { auditRunId: run1!.id });
      expect(replayAudit.outcome).toBe("skipped");
      expect(await client.db.select({ id: auditResults.id }).from(auditResults).where(eq(auditResults.runId, run1!.id))).toHaveLength(606);

      // Dataset 2 (separate account due to 1 shop per account constraint)
      const [shop2] = await client.db.insert(shops).values({ userId: user2!.id, platform: "shopee", category: "busana_uji2" }).returning();
      await seedRulesAndSkusFromCsv(client.db, shop2!.id, "shopee", "busana_uji2", "aturan_uji2.csv");

      const [upload2] = await client.db.insert(uploads).values({ shopId: shop2!.id, fileHash: "uji2-hash", status: "uploaded" }).returning();
      const file2 = path.join(tempDir, `${upload2!.id}.xlsx`);
      await copyFile(path.join(DOCS_DIR, "Income_uji2.xlsx"), file2);

      await enqueueParseUpload(worker.boss, { uploadId: upload2!.id, filePath: file2, fileName: "Income_uji2.xlsx" });
      await waitForCondition(async () => {
        const [u] = await client.db.select({ status: uploads.status }).from(uploads).where(eq(uploads.id, upload2!.id));
        return u?.status === "parsed";
      });

      const [run2] = await client.db
        .insert(auditRuns)
        .values({ uploadId: upload2!.id, status: "queued", configSnapshot: { platform: "shopee", category: "busana_uji2", discountSkus: [] } })
        .returning();
      await enqueueRunAudit(worker.boss, { auditRunId: run2!.id });
      await waitForCondition(async () => {
        const [r] = await client.db.select({ status: auditRuns.status }).from(auditRuns).where(eq(auditRuns.id, run2!.id));
        return r?.status === "completed";
      });

      const expected2 = await loadExpectedAnswers(path.join(DOCS_DIR, "kunci_jawaban2.csv"));
      const dbResults2 = await client.db
        .select({
          noPesanan: orderLines.orderNo,
          pemeriksaan: auditResults.checkType,
          status: auditResults.status,
          alasan: auditResults.reason,
          aktual: auditResults.actual,
          seharusnya: auditResults.expected,
          selisih: auditResults.diff,
        })
        .from(auditResults)
        .innerJoin(orderLines, eq(auditResults.orderLineId, orderLines.id))
        .where(eq(auditResults.runId, run2!.id));

      expect(dbResults2).toHaveLength(606);
      expect([...dbResults2].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))).toEqual(
        [...expected2].sort((a, b) => sortKey(a).localeCompare(sortKey(b))),
      );

      // Ensure logs never contain buyer PII or order numbers.
      const serializedLogs = JSON.stringify(logs);
      expect(serializedLogs).not.toContain("pembeli_rekaan_");
      expect(serializedLogs).not.toContain("SINTETIS00001");

      // Account deletion cascades all the way to audit_results and nulls audit_logs.user_id.
      await client.db.delete(users).where(eq(users.id, user!.id));
      await client.db.delete(users).where(eq(users.id, user2!.id));
      expect(await client.db.select({ id: auditResults.id }).from(auditResults).where(eq(auditResults.runId, run1!.id))).toHaveLength(0);
      expect(await client.db.select({ id: auditResults.id }).from(auditResults).where(eq(auditResults.runId, run2!.id))).toHaveLength(0);
      const [remainingLog] = await client.db.select().from(auditLogs).where(eq(auditLogs.id, logRow!.id));
      expect(remainingLog?.userId).toBeNull();
    } finally {
      await worker.stop();
    }
  });

  it("handles transient DB error with retry preserving temp file, prevents parallel execution via singleton policy, and commits running status externally", async () => {
    let parseAttempts = 0;
    let activeAuditCount = 0;
    let maxConcurrentAudit = 0;
    let sawRunningExternally = false;
    let transientFilePreserved = false;

    const [user] = await client.db.insert(users).values({ name: "Retry User", email: "retry@toko.id", role: "seller" }).returning();
    const [shop] = await client.db.insert(shops).values({ userId: user!.id, platform: "shopee", category: "retry_cat" }).returning();
    await seedRulesAndSkusFromCsv(client.db, shop!.id, "shopee", "retry_cat", "aturan_uji.csv");

    const [upload] = await client.db.insert(uploads).values({ shopId: shop!.id, fileHash: "retry-hash", status: "uploaded" }).returning();
    const tempFile = path.join(tempDir, `${upload!.id}.xlsx`);
    await copyFile(path.join(DOCS_DIR, "Income_sintetis_shopee.xlsx"), tempFile);

    const [run] = await client.db
      .insert(auditRuns)
      .values({ uploadId: upload!.id, status: "queued", configSnapshot: { platform: "shopee", category: "retry_cat", discountSkus: [] } })
      .returning();

    const worker = await startWorker({
      connectionString: DATABASE_URL!,
      db: client.db,
      tempDir,
      logger: { log: () => undefined },
      autoEnqueueAudit: false,
      retryLimit: 2,
      retryDelaySeconds: 1,
      pollingIntervalSeconds: 0.5,
      hooks: {
        async beforeParseCommit() {
          parseAttempts += 1;
          if (parseAttempts === 1) {
            transientFilePreserved = await fileExists(tempFile);
            throw new Error("Simulated transient DB failure");
          }
        },
        async beforeAuditCommit() {
          activeAuditCount += 1;
          maxConcurrentAudit = Math.max(maxConcurrentAudit, activeAuditCount);
          const [externalRow] = await client.db.select({ status: auditRuns.status }).from(auditRuns).where(eq(auditRuns.id, run!.id));
          if (externalRow?.status === "running") sawRunningExternally = true;
          await new Promise((r) => setTimeout(r, 150));
          activeAuditCount -= 1;
        },
      },
    });

    try {
      await enqueueParseUpload(worker.boss, { uploadId: upload!.id, filePath: tempFile, fileName: "Income_sintetis_shopee.xlsx" });
      await waitForCondition(async () => {
        const [u] = await client.db.select({ status: uploads.status }).from(uploads).where(eq(uploads.id, upload!.id));
        return u?.status === "parsed";
      });

      expect(parseAttempts).toBe(2);
      expect(transientFilePreserved).toBe(true);
      expect(await fileExists(tempFile)).toBe(false);
      expect(await client.db.select({ id: orderLines.id }).from(orderLines).where(eq(orderLines.uploadId, upload!.id))).toHaveLength(200);

      // Enqueue two concurrent run-audit jobs for the same auditRunId.
      await Promise.all([
        enqueueRunAudit(worker.boss, { auditRunId: run!.id }),
        enqueueRunAudit(worker.boss, { auditRunId: run!.id }),
      ]);
      await waitForCondition(async () => {
        const [r] = await client.db.select({ status: auditRuns.status }).from(auditRuns).where(eq(auditRuns.id, run!.id));
        return r?.status === "completed";
      });

      expect(maxConcurrentAudit).toBe(1);
      expect(sawRunningExternally).toBe(true);
      expect(await client.db.select({ id: auditResults.id }).from(auditResults).where(eq(auditResults.runId, run!.id))).toHaveLength(606);
    } finally {
      await worker.stop();
    }
  });

  it("enforces same-upload DB trigger, rule version tie-breaking, path validation, and 23h cleanup marking needs_mapping as failed", async () => {
    const [user] = await client.db.insert(users).values({ name: "Guard User", email: "guard@toko.id", role: "seller" }).returning();
    const [shop] = await client.db.insert(shops).values({ userId: user!.id, platform: "shopee", category: "tie_cat" }).returning();

    // Two published rules with identical valid_from -> version 2 must win; expired valid_to & draft must be ignored.
    const [ruleV1] = await client.db
      .insert(feeRules)
      .values({ platform: "shopee", feeType: "biaya_proses_rupiah", category: "tie_cat", fixedAmount: 1000, validFrom: "2026-10-25", version: 1, sourceUrl: "https://ex/1", publishedAt: new Date("2026-10-25T00:00:00Z") })
      .returning();
    const [ruleV2] = await client.db
      .insert(feeRules)
      .values({ platform: "shopee", feeType: "biaya_proses_rupiah", category: "tie_cat", fixedAmount: 1250, validFrom: "2026-10-25", version: 2, sourceUrl: "https://ex/2", publishedAt: new Date("2026-10-25T01:00:00Z") })
      .returning();
    await client.db
      .insert(feeRules)
      .values({ platform: "shopee", feeType: "biaya_proses_rupiah", category: "tie_cat", fixedAmount: 9999, validFrom: "2026-10-25", version: 3, sourceUrl: "https://ex/3", publishedAt: null });
    await client.db
      .insert(feeRules)
      .values({ platform: "shopee", feeType: "tarif_administrasi_persen", category: "tie_cat", rate: "8.0000", validFrom: "2026-10-01", validTo: "2026-10-20", version: 1, sourceUrl: "https://ex/exp", publishedAt: new Date("2026-10-01T00:00:00Z") });

    const [upA] = await client.db.insert(uploads).values({ shopId: shop!.id, fileHash: "upA", status: "parsed" }).returning();
    const [upB] = await client.db.insert(uploads).values({ shopId: shop!.id, fileHash: "upB", status: "parsed" }).returning();
    const [ordA] = await client.db.insert(orderLines).values({ uploadId: upA!.id, orderNo: "A1", orderDate: "2026-10-25", productPrice: 100000, totalIncome: 98750 }).returning();
    const [ordB] = await client.db.insert(orderLines).values({ uploadId: upB!.id, orderNo: "B1", orderDate: "2026-10-25", productPrice: 100000, totalIncome: 98750 }).returning();
    await client.db.insert(feeLines).values({ orderLineId: ordA!.id, feeType: "proses_pesanan", amount: -1250, isUnknownColumn: false });
    await client.db.insert(feeLines).values({ orderLineId: ordA!.id, feeType: "administrasi", amount: 0, isUnknownColumn: false });

    const [runA] = await client.db
      .insert(auditRuns)
      .values({ uploadId: upA!.id, status: "queued", configSnapshot: { platform: "shopee", category: "tie_cat", discountSkus: [] } })
      .returning();

    const auditRes = await executeRunAuditJob({ db: client.db, tempDir, logger: { log: () => undefined } }, { auditRunId: runA!.id });
    expect(auditRes.outcome).toBe("completed");

    const resultsA = await client.db.select().from(auditResults).where(eq(auditResults.runId, runA!.id));
    const prosesRow = resultsA.find((r) => r.checkType === "proses_pesanan");
    const adminRow = resultsA.find((r) => r.checkType === "administrasi");
    expect(prosesRow?.ruleId).toBe(ruleV2!.id);
    expect(prosesRow?.ruleId).not.toBe(ruleV1!.id);
    expect(prosesRow?.status).toBe("sesuai");
    expect(adminRow?.status).toBe("tidak_dapat_dipastikan");

    // Cross-upload insert must be rejected by DB trigger.
    await expect(
      client.db.insert(auditResults).values({ runId: runA!.id, orderLineId: ordB!.id, checkType: "total", status: "sesuai" }),
    ).rejects.toThrow();

    // Path traversal outside tempDir is rejected fatally without touching outside file.
    const [upBad] = await client.db.insert(uploads).values({ shopId: shop!.id, fileHash: "bad-path", status: "uploaded" }).returning();
    const badRes = await executeParseUploadJob(
      { db: client.db, tempDir, logger: { log: () => undefined } },
      { uploadId: upBad!.id, filePath: path.join(tempDir, "..", "outside.xlsx"), fileName: "outside.xlsx" },
    );
    expect(badRes.outcome).toBe("failed");
    expect(badRes.errorCode).toBe("INVALID_FILE_PATH");

    // 23h cleanup deletes expired files and marks both needs_mapping and uploaded rows as failed.
    const [upStaleMap] = await client.db.insert(uploads).values({ shopId: shop!.id, fileHash: "stale-map", status: "needs_mapping" }).returning();
    const [upStaleUploaded] = await client.db.insert(uploads).values({ shopId: shop!.id, fileHash: "stale-uploaded", status: "uploaded" }).returning();
    const staleMapFile = path.join(tempDir, `${upStaleMap!.id}.csv`);
    const staleUploadedFile = path.join(tempDir, `${upStaleUploaded!.id}.xlsx`);
    const freshFile = path.join(tempDir, "fresh.csv");
    await writeFile(staleMapFile, "a,b\n1,2\n");
    await writeFile(staleUploadedFile, "a,b\n1,2\n");
    await writeFile(freshFile, "a,b\n1,2\n");
    const oldTime = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await utimes(staleMapFile, oldTime, oldTime);
    await utimes(staleUploadedFile, oldTime, oldTime);

    const sweep = await cleanupExpiredTempFiles(client.db, tempDir);
    expect(sweep.deletedFiles).toBe(2);
    expect(await fileExists(staleMapFile)).toBe(false);
    expect(await fileExists(staleUploadedFile)).toBe(false);
    expect(await fileExists(freshFile)).toBe(true);
    const [staleMapRow] = await client.db.select({ status: uploads.status }).from(uploads).where(eq(uploads.id, upStaleMap!.id));
    const [staleUploadedRow] = await client.db.select({ status: uploads.status }).from(uploads).where(eq(uploads.id, upStaleUploaded!.id));
    expect(staleMapRow?.status).toBe("failed");
    expect(staleUploadedRow?.status).toBe("failed");
  });
});
