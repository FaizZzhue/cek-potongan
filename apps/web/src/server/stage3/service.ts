import path from "node:path";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { auditLogs, auditResults, auditRuns, authRateLimits, feeRules, orderLines, shops, uploads, users, verifications } from "@cek-potongan/db";
import { detectFileExtension, QUEUE_PARSE_UPLOAD, QUEUE_RUN_AUDIT, removeTempFileSafely, resolveSafeTempFilePath, runWithPgClientTransaction } from "@cek-potongan/worker";
import { getAuthenticatedSession } from "../auth/guards.js";
import { isIllustrativeRulesAllowed } from "../config.js";
import { jsonError, jsonOk } from "../http.js";
import { isCsrfOriginValid } from "../security/csrf.js";
import { consumeRateLimit, MAX_IP_EMAIL_ATTEMPTS } from "../security/rate-limit.js";
import { findOwnedAuditRun, findOwnedUpload, type Stage2Context } from "../stage2/service.js";
import { buildPdfExport, formatCsvExport, type ExportAuditRow } from "./exporters.js";

const exportPayloadSchema = z.object({
  format: z.enum(["csv", "pdf"]),
  resultIds: z.array(z.string().uuid()).max(10000).optional(),
});

const deleteAccountSchema = z.object({
  password: z.string().min(1).max(128),
});

function getDiffMeaning(checkType: string): string {
  if (checkType === "total") {
    return "Negatif (-) = uang diterima kurang dari komponen; Positif (+) = uang diterima lebih";
  }
  return "Positif (+) = potongan berlebih; Negatif (-) = potongan kurang";
}

async function parseJson<T>(request: Request, schema: z.ZodType<T>): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { ok: false, response: jsonError(400, "VALIDATION_ERROR", "Body JSON tidak valid.") };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, response: jsonError(400, "VALIDATION_ERROR", "Data permintaan tidak valid.") };
  return { ok: true, data: parsed.data };
}

export async function handleGetAuditResults(ctx: Stage2Context, request: Request, auditId: string): Promise<Response> {
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const owned = await findOwnedAuditRun(ctx.db, session.userId, auditId);
  if (!owned) return jsonError(404, "NOT_FOUND", "Audit tidak ditemukan.");

  const url = new URL(request.url);
  const statusFilter = url.searchParams.get("status")?.trim() || undefined;
  const checkTypeFilter = url.searchParams.get("checkType")?.trim() || undefined;
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(200, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "50", 10) || 50));
  const offset = (page - 1) * limit;

  const allSummaryRows = await ctx.db
    .select({
      checkType: auditResults.checkType,
      status: auditResults.status,
      diff: auditResults.diff,
      isIllustrative: feeRules.isIllustrative,
    })
    .from(auditResults)
    .leftJoin(feeRules, eq(auditResults.ruleId, feeRules.id))
    .where(eq(auditResults.runId, auditId));

  const byCheckMap = new Map<string, { checkType: string; sesuai: number; selisih: number; tidakDapatDipastikan: number; totalDiff: number; meaning: string }>();
  let totalSesuai = 0;
  let totalSelisih = 0;
  let totalUncertain = 0;
  let hasIllustrativeRules = false;

  for (const r of allSummaryRows) {
    if (r.isIllustrative) hasIllustrativeRules = true;
    const entry = byCheckMap.get(r.checkType) ?? {
      checkType: r.checkType,
      sesuai: 0,
      selisih: 0,
      tidakDapatDipastikan: 0,
      totalDiff: 0,
      meaning: getDiffMeaning(r.checkType),
    };
    if (r.status === "sesuai") {
      entry.sesuai += 1;
      totalSesuai += 1;
    } else if (r.status === "selisih") {
      entry.selisih += 1;
      totalSelisih += 1;
      entry.totalDiff += r.diff ?? 0;
    } else {
      entry.tidakDapatDipastikan += 1;
      totalUncertain += 1;
    }
    byCheckMap.set(r.checkType, entry);
  }

  const conditions = [eq(auditResults.runId, auditId)];
  if (statusFilter) conditions.push(eq(auditResults.status, statusFilter));
  if (checkTypeFilter) conditions.push(eq(auditResults.checkType, checkTypeFilter));

  const [countRow] = await ctx.db
    .select({ count: sql<number>`count(*)::int` })
    .from(auditResults)
    .where(and(...conditions));

  const items = await ctx.db
    .select({
      id: auditResults.id,
      orderNo: orderLines.orderNo,
      sku: orderLines.sku,
      orderDate: orderLines.orderDate,
      isDuplicateOrder: orderLines.isDuplicate,
      checkType: auditResults.checkType,
      status: auditResults.status,
      reason: auditResults.reason,
      actual: auditResults.actual,
      expected: auditResults.expected,
      diff: auditResults.diff,
      ruleVersion: feeRules.version,
      ruleSourceUrl: feeRules.sourceUrl,
      isIllustrative: feeRules.isIllustrative,
    })
    .from(auditResults)
    .innerJoin(orderLines, eq(auditResults.orderLineId, orderLines.id))
    .leftJoin(feeRules, eq(auditResults.ruleId, feeRules.id))
    .where(and(...conditions))
    .orderBy(orderLines.orderNo, auditResults.checkType)
    .limit(limit)
    .offset(offset);

  return jsonOk({
    auditId,
    uploadId: owned.run.uploadId,
    status: owned.run.status,
    hasIllustrativeRules,
    warnings: {
      duplicateOrderNumbers: owned.upload.duplicateOrderNumbers,
      unknownFeeColumns: owned.upload.unknownFeeColumns,
    },
    summary: {
      totalRows: allSummaryRows.length,
      sesuai: totalSesuai,
      selisih: totalSelisih,
      tidakDapatDipastikan: totalUncertain,
      byCheckType: [...byCheckMap.values()],
    },
    pagination: { page, limit, totalFiltered: countRow?.count ?? 0 },
    items: items.map((i) => ({ ...i, isIllustrative: Boolean(i.isIllustrative) })),
  });
}

export async function handleExportAudit(ctx: Stage2Context, request: Request, auditId: string): Promise<Response> {
  if (!isCsrfOriginValid(request, ctx.env)) return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const owned = await findOwnedAuditRun(ctx.db, session.userId, auditId);
  if (!owned) return jsonError(404, "NOT_FOUND", "Audit tidak ditemukan.");

  const body = await parseJson(request, exportPayloadSchema);
  if (!body.ok) return body.response;

  const conditions = [eq(auditResults.runId, auditId)];
  if (body.data.resultIds && body.data.resultIds.length > 0) {
    conditions.push(inArray(auditResults.id, body.data.resultIds));
  }

  const rawRows = await ctx.db
    .select({
      orderNo: orderLines.orderNo,
      sku: orderLines.sku,
      orderDate: orderLines.orderDate,
      checkType: auditResults.checkType,
      status: auditResults.status,
      reason: auditResults.reason,
      actual: auditResults.actual,
      expected: auditResults.expected,
      diff: auditResults.diff,
      ruleVersion: feeRules.version,
      ruleSourceUrl: feeRules.sourceUrl,
      isIllustrative: feeRules.isIllustrative,
    })
    .from(auditResults)
    .innerJoin(orderLines, eq(auditResults.orderLineId, orderLines.id))
    .leftJoin(feeRules, eq(auditResults.ruleId, feeRules.id))
    .where(and(...conditions))
    .orderBy(orderLines.orderNo, auditResults.checkType);

  const exportRows: ExportAuditRow[] = rawRows.map((r) => ({ ...r, isIllustrative: Boolean(r.isIllustrative) }));
  const hasIllustrativeRules = exportRows.some((r) => r.isIllustrative);
  const action = body.data.format === "csv" ? "audit_exported_csv" : "audit_exported_pdf";
  await ctx.db.insert(auditLogs).values({ userId: session.userId, action });

  if (body.data.format === "csv") {
    const csv = formatCsvExport(exportRows, { auditId, hasIllustrativeRules });
    return new Response(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="klarifikasi-${auditId}.csv"`,
      },
    });
  }

  const pdfBytes = await buildPdfExport(exportRows, { auditId, hasIllustrativeRules });
  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="klarifikasi-${auditId}.pdf"`,
    },
  });
}

async function cancelAndDeleteBossJobs(
  ctx: Stage2Context,
  parseJobIds: readonly string[],
  auditJobIds: readonly string[],
  bossTxDb: { executeSql(text: string, values: unknown[]): Promise<{ rows: unknown[] }> },
): Promise<void> {
  if (parseJobIds.length > 0) {
    await ctx.boss.cancel(QUEUE_PARSE_UPLOAD, [...parseJobIds], { db: bossTxDb });
    await ctx.boss.deleteJob(QUEUE_PARSE_UPLOAD, [...parseJobIds], { db: bossTxDb });
  }
  if (auditJobIds.length > 0) {
    await ctx.boss.cancel(QUEUE_RUN_AUDIT, [...auditJobIds], { db: bossTxDb });
    await ctx.boss.deleteJob(QUEUE_RUN_AUDIT, [...auditJobIds], { db: bossTxDb });
  }
}

export async function handleDeleteUpload(ctx: Stage2Context, request: Request, uploadId: string): Promise<Response> {
  if (!isCsrfOriginValid(request, ctx.env)) return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const owned = await findOwnedUpload(ctx.db, session.userId, uploadId);
  if (!owned) return jsonError(404, "NOT_FOUND", "Unggahan tidak ditemukan.");

  const ext = detectFileExtension(owned.upload.fileName ?? "") ?? ".xlsx";
  const tempPath = resolveSafeTempFilePath(ctx.tempDir, path.join(ctx.tempDir, `${uploadId}${ext}`));

  await runWithPgClientTransaction(ctx.pool, async (txDb, bossTxDb) => {
    const runs = await txDb.select({ jobId: auditRuns.jobId }).from(auditRuns).where(eq(auditRuns.uploadId, uploadId));
    const parseJobIds = owned.upload.jobId ? [owned.upload.jobId] : [];
    const auditJobIds = runs.map((r) => r.jobId).filter((id): id is string => Boolean(id));
    await cancelAndDeleteBossJobs(ctx, parseJobIds, auditJobIds, bossTxDb);

    await txDb.delete(uploads).where(eq(uploads.id, uploadId));
    await txDb.insert(auditLogs).values({ userId: session.userId, action: "upload_deleted" });
  });

  // Delete temporary file only AFTER the DB delete transaction commits.
  if (tempPath) await removeTempFileSafely(ctx.tempDir, tempPath);
  return jsonOk({ deleted: true });
}

export async function handleDeleteAccount(ctx: Stage2Context, request: Request): Promise<Response> {
  if (!isCsrfOriginValid(request, ctx.env)) return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  // Rate limit strictly by userId (independent of IP) so rotating IPs cannot brute-force password confirmation.
  const deleteRateKey = `delete_account:user:${session.userId}`;
  const rateDecision = await consumeRateLimit(ctx.db, deleteRateKey, MAX_IP_EMAIL_ATTEMPTS);
  if (!rateDecision.allowed) {
    return jsonError(429, "RATE_LIMITED", "Terlalu banyak percobaan penghapusan akun. Coba lagi nanti.", { "retry-after": String(rateDecision.retryAfterSeconds) });
  }

  const body = await parseJson(request, deleteAccountSchema);
  if (!body.ok) return body.response;

  // Verify current password using Better Auth (no custom crypto).
  try {
    const check = await ctx.auth.api.signInEmail({
      body: { email: session.email.toLowerCase(), password: body.data.password },
      headers: request.headers,
      asResponse: true,
    });
    if (!check.ok) return jsonError(401, "INVALID_CREDENTIALS", "Kata sandi konfirmasi salah.");
  } catch {
    return jsonError(401, "INVALID_CREDENTIALS", "Kata sandi konfirmasi salah.");
  }

  const tempPathsToRemove: string[] = [];
  const lowerEmail = session.email.toLowerCase();
  const rateLimitSuffix = `:${lowerEmail}`;

  await runWithPgClientTransaction(ctx.pool, async (txDb, bossTxDb) => {
    const userShops = await txDb.select({ id: shops.id }).from(shops).where(eq(shops.userId, session.userId));
    const shopIds = userShops.map((s) => s.id);
    if (shopIds.length > 0) {
      const userUploads = await txDb.select({ id: uploads.id, fileName: uploads.fileName, jobId: uploads.jobId }).from(uploads).where(inArray(uploads.shopId, shopIds));
      const uploadIds = userUploads.map((u) => u.id);
      const parseJobIds = userUploads.map((u) => u.jobId).filter((id): id is string => Boolean(id));
      for (const u of userUploads) {
        const ext = detectFileExtension(u.fileName ?? "") ?? ".xlsx";
        const safe = resolveSafeTempFilePath(ctx.tempDir, path.join(ctx.tempDir, `${u.id}${ext}`));
        if (safe) tempPathsToRemove.push(safe);
      }
      const userRuns = uploadIds.length > 0 ? await txDb.select({ jobId: auditRuns.jobId }).from(auditRuns).where(inArray(auditRuns.uploadId, uploadIds)) : [];
      const auditJobIds = userRuns.map((r) => r.jobId).filter((id): id is string => Boolean(id));
      await cancelAndDeleteBossJobs(ctx, parseJobIds, auditJobIds, bossTxDb);
    }

    // Exact match on verifications.value (userId or email); literal suffix match on auth_rate_limits + userId delete key.
    await txDb.delete(verifications).where(sql`${verifications.value} = ${session.userId} OR lower(${verifications.value}) = ${lowerEmail}`);
    await txDb.delete(authRateLimits).where(
      sql`(${authRateLimits.key} LIKE '%:ip_email:%' AND right(${authRateLimits.key}, length(${rateLimitSuffix})) = ${rateLimitSuffix}) OR ${authRateLimits.key} = ${deleteRateKey}`,
    );

    await txDb.delete(users).where(eq(users.id, session.userId));
    await txDb.insert(auditLogs).values({ userId: null, action: "account_deleted" });
  });

  // Remove temp files only AFTER transaction commit succeeds.
  for (const filePath of tempPathsToRemove) {
    await removeTempFileSafely(ctx.tempDir, filePath);
  }

  return jsonOk({ deleted: true });
}

export async function handleAdminListFeeRules(ctx: Stage2Context, request: Request): Promise<Response> {
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");
  if (session.role !== "admin") return jsonError(403, "FORBIDDEN", "Akses khusus admin.");

  const rules = await ctx.db.select().from(feeRules).orderBy(desc(feeRules.createdAt));
  return jsonOk({ rules });
}

export async function handleAdminPublishFeeRule(ctx: Stage2Context, request: Request, ruleId: string): Promise<Response> {
  if (!isCsrfOriginValid(request, ctx.env)) return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");
  if (session.role !== "admin") return jsonError(403, "FORBIDDEN", "Akses khusus admin.");

  const [existing] = await ctx.db.select().from(feeRules).where(eq(feeRules.id, ruleId));
  if (!existing) return jsonError(404, "NOT_FOUND", "Aturan tidak ditemukan.");
  if (existing.publishedAt) return jsonError(409, "ALREADY_PUBLISHED", "Aturan ini sudah terbit dan terkunci.");
  if (existing.isIllustrative && !isIllustrativeRulesAllowed(ctx.env)) {
    return jsonError(403, "ILLUSTRATIVE_RULES_DISABLED", "Aturan tarif ilustratif tidak diizinkan pada lingkungan ini.");
  }

  const [published] = await ctx.db.transaction(async (tx) => {
    const updated = await tx.update(feeRules).set({ publishedAt: new Date() }).where(eq(feeRules.id, ruleId)).returning();
    await tx.insert(auditLogs).values({ userId: session.userId, action: "fee_rule_published" });
    return updated;
  });
  return jsonOk({ rule: published });
}
