import { readFile } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { feeLines, orderLines, uploads, type Database } from "@cek-potongan/db";
import { parseReport } from "../parser/parse-report.js";
import type { ParseReportSuccess } from "../parser/types.js";
import { createAndEnqueueAuditRunInTx, runWithPgClientTransaction, type PgBossTxDb } from "./audit-enqueue.js";
import { removeTempFileSafely, resolveSafeTempFilePath } from "./temp-files.js";
import type { JobAttemptInfo, ParseUploadOutcome, ParseUploadPayload, WorkerJobDeps } from "./types.js";

const PARSABLE_STATUSES = new Set(["uploaded", "needs_mapping"]);

async function markUploadFailed(db: Database, uploadId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [locked] = await tx.select({ id: uploads.id, status: uploads.status }).from(uploads).where(eq(uploads.id, uploadId)).for("update");
    if (!locked || !PARSABLE_STATUSES.has(locked.status)) return;
    await tx.update(uploads).set({ status: "failed" }).where(eq(uploads.id, uploadId));
  });
}

function buildFeeRowsForOrder(orderLineId: string, order: ParseReportSuccess["orders"][number]) {
  const rows: Array<typeof feeLines.$inferInsert> = [
    { orderLineId, feeType: "administrasi", amount: order.biayaAdministrasi, isUnknownColumn: false },
    { orderLineId, feeType: "proses_pesanan", amount: order.biayaProsesPesanan, isUnknownColumn: false },
  ];
  if (order.biayaProgram !== 0) {
    rows.push({ orderLineId, feeType: "layanan_program", amount: order.biayaProgram, isUnknownColumn: false });
  }
  for (const unknown of order.biayaTakDikenal ?? []) {
    rows.push({ orderLineId, feeType: unknown.nama, amount: unknown.nilai, isUnknownColumn: true });
  }
  return rows;
}

async function persistParsedInTx(
  tx: Database,
  deps: WorkerJobDeps,
  uploadId: string,
  parsed: ParseReportSuccess,
  bossTxDb?: PgBossTxDb,
): Promise<ParseUploadOutcome> {
  const [locked] = await tx.select({ id: uploads.id, status: uploads.status }).from(uploads).where(eq(uploads.id, uploadId)).for("update");
  if (!locked || !PARSABLE_STATUSES.has(locked.status)) {
    return { outcome: "skipped", status: locked?.status ?? "missing" };
  }

  await tx.delete(orderLines).where(eq(orderLines.uploadId, uploadId));

  const duplicateSet = new Set(parsed.duplicateOrderNumbers);
  if (parsed.orders.length > 0) {
    const insertedOrders = await tx
      .insert(orderLines)
      .values(
        parsed.orders.map((o) => ({
          uploadId,
          orderNo: o.noPesanan,
          sku: o.sku === "" ? null : o.sku,
          quantity: o.jumlah,
          orderDate: o.tanggalPesanan,
          releaseDate: o.tanggalDanaDilepaskan ?? null,
          productPrice: o.hargaProduk,
          refundAmount: o.pengembalianDana,
          totalIncome: o.totalPenghasilan,
          isDuplicate: duplicateSet.has(o.noPesanan),
        })),
      )
      .returning({ id: orderLines.id });

    const allFeeRows: Array<typeof feeLines.$inferInsert> = [];
    for (let i = 0; i < insertedOrders.length; i += 1) {
      const orderRow = parsed.orders[i];
      const inserted = insertedOrders[i];
      if (orderRow && inserted) allFeeRows.push(...buildFeeRowsForOrder(inserted.id, orderRow));
    }
    if (allFeeRows.length > 0) await tx.insert(feeLines).values(allFeeRows);
  }

  await tx
    .update(uploads)
    .set({ status: "parsed", unknownFeeColumns: parsed.unknownFeeColumns, duplicateOrderNumbers: parsed.duplicateOrderNumbers })
    .where(eq(uploads.id, uploadId));

  let auditId: string | undefined;
  if (deps.autoEnqueueAudit && deps.boss) {
    const auditCreated = await createAndEnqueueAuditRunInTx(tx, deps.boss, uploadId, bossTxDb);
    if (auditCreated.ok) auditId = auditCreated.auditId;
  }

  if (deps.hooks?.beforeParseCommit) await deps.hooks.beforeParseCommit();
  return { outcome: "parsed", status: "parsed", orderCount: parsed.orders.length, auditId };
}

async function persistParsedUpload(deps: WorkerJobDeps, uploadId: string, parsed: ParseReportSuccess): Promise<ParseUploadOutcome> {
  if (deps.pool && deps.autoEnqueueAudit && deps.boss) {
    return runWithPgClientTransaction(deps.pool, (txDb, bossTxDb) => persistParsedInTx(txDb, deps, uploadId, parsed, bossTxDb));
  }
  return deps.db.transaction((tx) => persistParsedInTx(tx as unknown as Database, deps, uploadId, parsed));
}

export async function executeParseUploadJob(
  deps: WorkerJobDeps,
  payload: ParseUploadPayload,
  attemptInfo: JobAttemptInfo = { retryCount: 0, retryLimit: 0 },
): Promise<ParseUploadOutcome> {
  const startedAt = Date.now();
  const isFinalAttempt = attemptInfo.retryCount >= attemptInfo.retryLimit;

  const [existing] = await deps.db.select({ status: uploads.status }).from(uploads).where(eq(uploads.id, payload.uploadId));
  if (!existing || !PARSABLE_STATUSES.has(existing.status)) {
    deps.logger.log({ level: "info", event: "parse_upload.skipped", uploadId: payload.uploadId, status: existing?.status ?? "missing" });
    return { outcome: "skipped", status: existing?.status ?? "missing" };
  }

  const safePath = resolveSafeTempFilePath(deps.tempDir, payload.filePath);
  if (!safePath) {
    await markUploadFailed(deps.db, payload.uploadId);
    deps.logger.log({ level: "warn", event: "parse_upload.invalid_path", uploadId: payload.uploadId, errorCode: "INVALID_FILE_PATH" });
    return { outcome: "failed", status: "failed", errorCode: "INVALID_FILE_PATH" };
  }

  try {
    const buffer = await readFile(safePath);
    const parsed = await parseReport({ fileName: payload.fileName, buffer, manualMapping: payload.manualMapping });

    if (!parsed.ok && parsed.code === "MAPPING_REQUIRED") {
      await deps.db.transaction(async (tx) => {
        const [locked] = await tx.select({ status: uploads.status }).from(uploads).where(eq(uploads.id, payload.uploadId)).for("update");
        if (locked && PARSABLE_STATUSES.has(locked.status)) {
          await tx.update(uploads).set({ status: "needs_mapping" }).where(eq(uploads.id, payload.uploadId));
        }
      });
      deps.logger.log({ level: "info", event: "parse_upload.needs_mapping", uploadId: payload.uploadId, status: "needs_mapping", durationMs: Date.now() - startedAt });
      return { outcome: "needs_mapping", status: "needs_mapping", errorCode: parsed.code };
    }

    if (!parsed.ok) {
      await markUploadFailed(deps.db, payload.uploadId);
      await removeTempFileSafely(deps.tempDir, safePath);
      deps.logger.log({ level: "warn", event: "parse_upload.fatal_error", uploadId: payload.uploadId, status: "failed", errorCode: parsed.code, durationMs: Date.now() - startedAt });
      return { outcome: "failed", status: "failed", errorCode: parsed.code };
    }

    const result = await persistParsedUpload(deps, payload.uploadId, parsed);
    if (result.outcome === "parsed") {
      await removeTempFileSafely(deps.tempDir, safePath);
    }
    deps.logger.log({ level: "info", event: "parse_upload.completed", uploadId: payload.uploadId, status: result.status, orderCount: result.orderCount, durationMs: Date.now() - startedAt });
    return result;
  } catch (err: unknown) {
    const pgErr = err as { code?: string; cause?: { code?: string } };
    const code = pgErr.code ?? pgErr.cause?.code;
    // If the upload row was deleted concurrently while this job was running, stop cleanly without retrying.
    if (code === "23503") {
      await removeTempFileSafely(deps.tempDir, safePath);
      deps.logger.log({ level: "info", event: "parse_upload.upload_deleted_midflight", uploadId: payload.uploadId, status: "skipped", durationMs: Date.now() - startedAt });
      return { outcome: "skipped", status: "missing" };
    }
    deps.logger.log({
      level: "error",
      event: "parse_upload.transient_error",
      uploadId: payload.uploadId,
      errorCode: "TRANSIENT_ERROR",
      attempt: attemptInfo.retryCount + 1,
      maxAttempts: attemptInfo.retryLimit + 1,
      durationMs: Date.now() - startedAt,
    });
    if (isFinalAttempt) {
      await markUploadFailed(deps.db, payload.uploadId);
      await removeTempFileSafely(deps.tempDir, safePath);
    }
    throw err;
  }
}
