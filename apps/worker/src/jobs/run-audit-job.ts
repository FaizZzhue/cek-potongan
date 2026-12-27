import { auditOrder, type OrderRow, type UnknownFeeItem } from "@cek-potongan/audit-engine";
import { eq, inArray } from "drizzle-orm";
import { auditResults, auditRuns, discountSkus, feeLines, orderLines, shops, uploads, type AuditRunConfigSnapshot, type Database } from "@cek-potongan/db";
import { buildAuditRulesFromDb, loadPublishedRulesForShop } from "./rule-loader.js";
import type { JobAttemptInfo, RunAuditOutcome, RunAuditPayload, WorkerJobDeps } from "./types.js";

type FeeLineRow = typeof feeLines.$inferSelect;
type OrderLineRow = typeof orderLines.$inferSelect;

interface PreparedAuditRun {
  readonly uploadId: string;
  readonly configSnapshot: AuditRunConfigSnapshot;
}

async function transitionRunToRunning(db: Database, auditRunId: string): Promise<{ ok: true; data: PreparedAuditRun } | { ok: false; result: RunAuditOutcome }> {
  return db.transaction(async (tx) => {
    const [run] = await tx.select().from(auditRuns).where(eq(auditRuns.id, auditRunId)).for("update");
    if (!run) return { ok: false, result: { outcome: "skipped", status: "missing" } };
    if (run.status === "completed") return { ok: false, result: { outcome: "skipped", status: "completed" } };

    const [upload] = await tx.select().from(uploads).where(eq(uploads.id, run.uploadId));
    if (!upload || upload.status !== "parsed") {
      await tx.update(auditRuns).set({ status: "failed", finishedAt: new Date() }).where(eq(auditRuns.id, auditRunId));
      return { ok: false, result: { outcome: "failed", status: "failed" } };
    }

    let snapshot = run.configSnapshot;
    if (run.status === "queued") {
      const [shop] = await tx.select().from(shops).where(eq(shops.id, upload.shopId));
      if (!shop) {
        await tx.update(auditRuns).set({ status: "failed", finishedAt: new Date() }).where(eq(auditRuns.id, auditRunId));
        return { ok: false, result: { outcome: "failed", status: "failed" } };
      }
      const skus = await tx.select({ sku: discountSkus.sku, activeFrom: discountSkus.activeFrom }).from(discountSkus).where(eq(discountSkus.shopId, shop.id));
      skus.sort((a, b) => a.sku.localeCompare(b.sku) || a.activeFrom.localeCompare(b.activeFrom));
      snapshot = { platform: shop.platform, category: shop.category, discountSkus: skus };
    }

    await tx.update(auditRuns).set({ status: "running", configSnapshot: snapshot }).where(eq(auditRuns.id, auditRunId));
    return { ok: true, data: { uploadId: upload.id, configSnapshot: snapshot } };
  });
}

function buildOrderRowAndFeeMap(order: OrderLineRow, orderFees: readonly FeeLineRow[]): { orderRow: OrderRow; feeIdByType: Map<string, string>; unknownFees: FeeLineRow[] } {
  const feeIdByType = new Map<string, string>();
  const unknownFees: FeeLineRow[] = [];
  const unknownItems: UnknownFeeItem[] = [];
  let biayaAdministrasi = 0;
  let biayaProsesPesanan = 0;
  let biayaProgram = 0;

  for (const fee of orderFees) {
    if (fee.isUnknownColumn) {
      unknownFees.push(fee);
      unknownItems.push({ nama: fee.feeType, nilai: fee.amount });
      continue;
    }
    feeIdByType.set(fee.feeType, fee.id);
    if (fee.feeType === "administrasi") biayaAdministrasi = fee.amount ?? 0;
    else if (fee.feeType === "proses_pesanan") biayaProsesPesanan = fee.amount ?? 0;
    else if (fee.feeType === "layanan_program") biayaProgram = fee.amount ?? 0;
  }

  const orderRow: OrderRow = {
    noPesanan: order.orderNo,
    sku: order.sku ?? "",
    jumlah: order.quantity ?? 0,
    tanggalPesanan: order.orderDate,
    tanggalDanaDilepaskan: order.releaseDate ?? undefined,
    hargaProduk: order.productPrice,
    pengembalianDana: order.refundAmount,
    biayaAdministrasi,
    biayaProsesPesanan,
    biayaProgram,
    totalPenghasilan: order.totalIncome,
    ...(unknownItems.length > 0 ? { biayaTakDikenal: unknownItems } : {}),
  };

  return { orderRow, feeIdByType, unknownFees };
}

export async function executeRunAuditJob(
  deps: WorkerJobDeps,
  payload: RunAuditPayload,
  attemptInfo: JobAttemptInfo = { retryCount: 0, retryLimit: 0 },
): Promise<RunAuditOutcome> {
  const startedAt = Date.now();
  const isFinalAttempt = attemptInfo.retryCount >= attemptInfo.retryLimit;

  // Commit status='running' in its own transaction so external observers see live progress.
  const prepared = await transitionRunToRunning(deps.db, payload.auditRunId);
  if (!prepared.ok) {
    deps.logger.log({ level: "info", event: "run_audit.skipped_or_invalid", auditRunId: payload.auditRunId, status: prepared.result.status });
    return prepared.result;
  }

  try {
    const resultCount = await deps.db.transaction(async (tx) => {
      const [locked] = await tx.select({ status: auditRuns.status }).from(auditRuns).where(eq(auditRuns.id, payload.auditRunId)).for("update");
      if (!locked || locked.status === "completed") return -1;

      const orders = await tx.select().from(orderLines).where(eq(orderLines.uploadId, prepared.data.uploadId));
      const orderIds = orders.map((o) => o.id);
      const fees = orderIds.length > 0 ? await tx.select().from(feeLines).where(inArray(feeLines.orderLineId, orderIds)) : [];

      const feesByOrderId = new Map<string, FeeLineRow[]>();
      for (const fee of fees) {
        const list = feesByOrderId.get(fee.orderLineId);
        if (list) list.push(fee);
        else feesByOrderId.set(fee.orderLineId, [fee]);
      }

      const published = await loadPublishedRulesForShop(tx as unknown as Database, prepared.data.configSnapshot.platform, prepared.data.configSnapshot.category);
      const { auditRules, validRuleIds } = buildAuditRulesFromDb(published, prepared.data.configSnapshot);

      const rowsToInsert: Array<typeof auditResults.$inferInsert> = [];
      for (const order of orders) {
        const { orderRow, feeIdByType, unknownFees } = buildOrderRowAndFeeMap(order, feesByOrderId.get(order.id) ?? []);
        for (const check of auditOrder(orderRow, auditRules)) {
          rowsToInsert.push({
            runId: payload.auditRunId,
            orderLineId: order.id,
            checkType: check.pemeriksaan,
            feeLineId: check.pemeriksaan === "total" ? null : (feeIdByType.get(check.pemeriksaan) ?? null),
            ruleId: check.versiAturan && validRuleIds.has(check.versiAturan) ? check.versiAturan : null,
            actual: check.aktual,
            expected: check.seharusnya,
            diff: check.selisih,
            status: check.status,
            reason: check.alasan,
          });
        }
        for (const unknownFee of unknownFees) {
          rowsToInsert.push({
            runId: payload.auditRunId,
            orderLineId: order.id,
            checkType: `kolom_tak_dikenal:${unknownFee.feeType}`,
            feeLineId: unknownFee.id,
            ruleId: null,
            actual: unknownFee.amount,
            expected: null,
            diff: null,
            status: "tidak_dapat_dipastikan",
            reason: "kolom_biaya_tidak_dikenal",
          });
        }
      }

      await tx.delete(auditResults).where(eq(auditResults.runId, payload.auditRunId));
      if (rowsToInsert.length > 0) await tx.insert(auditResults).values(rowsToInsert);
      await tx.update(auditRuns).set({ status: "completed", finishedAt: new Date() }).where(eq(auditRuns.id, payload.auditRunId));

      if (deps.hooks?.beforeAuditCommit) await deps.hooks.beforeAuditCommit();
      return rowsToInsert.length;
    });

    if (resultCount < 0) return { outcome: "skipped", status: "completed" };
    deps.logger.log({ level: "info", event: "run_audit.completed", auditRunId: payload.auditRunId, status: "completed", resultCount, durationMs: Date.now() - startedAt });
    return { outcome: "completed", status: "completed", resultCount };
  } catch (err: unknown) {
    const pgErr = err as { code?: string; cause?: { code?: string } };
    const code = pgErr.code ?? pgErr.cause?.code;
    // If parent upload/run was deleted concurrently while auditing, stop cleanly without retrying.
    if (code === "23503") {
      deps.logger.log({ level: "info", event: "run_audit.deleted_midflight", auditRunId: payload.auditRunId, status: "skipped", durationMs: Date.now() - startedAt });
      return { outcome: "skipped", status: "missing" };
    }
    deps.logger.log({
      level: "error",
      event: "run_audit.transient_error",
      auditRunId: payload.auditRunId,
      errorCode: "TRANSIENT_ERROR",
      attempt: attemptInfo.retryCount + 1,
      maxAttempts: attemptInfo.retryLimit + 1,
      durationMs: Date.now() - startedAt,
    });
    if (isFinalAttempt) {
      await deps.db.update(auditRuns).set({ status: "failed", finishedAt: new Date() }).where(eq(auditRuns.id, payload.auditRunId));
    }
    throw err;
  }
}
