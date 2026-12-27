import { createHash, randomUUID } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, desc, eq, inArray } from "drizzle-orm";
import type PgBoss from "pg-boss";
import type { Pool } from "pg";
import { z } from "zod";
import { auditResults, auditRuns, columnMappings, discountSkus, shops, uploads, type Database } from "@cek-potongan/db";
import { createAndEnqueueAuditRun, detectFileExtension, parseReport, removeTempFileSafely, resolveSafeTempFilePath, runWithPgClientTransaction, sendParseUploadInTx, validateFileBeforeRead, type ColumnMapping } from "@cek-potongan/worker";
import type { AppAuth } from "../auth/auth-instance.js";
import { findOwnedShop, getAuthenticatedSession } from "../auth/guards.js";
import type { EnvRecord } from "../config.js";
import { jsonError, jsonOk } from "../http.js";
import { isCsrfOriginValid } from "../security/csrf.js";
import { readBoundedUploadedFile } from "../uploads/stream-limit.js";

export interface Stage2Context {
  readonly db: Database;
  readonly pool: Pool;
  readonly boss: PgBoss;
  readonly auth: AppAuth;
  readonly tempDir: string;
  readonly env?: EnvRecord;
}

const discountSkuSchema = z.object({ sku: z.string().trim().min(1).max(120), activeFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
const shopPayloadSchema = z.object({ platform: z.string().trim().min(1).max(64), category: z.string().trim().min(1).max(64), discountSkus: z.array(discountSkuSchema).max(5000).optional() });
const mappingPayloadSchema = z.object({
  format: z.string().trim().min(1).max(64).default("custom"),
  saveForReuse: z.boolean().optional(),
  mapping: z.record(z.string(), z.string().trim().min(1)),
});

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

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function getPgErrorCode(err: unknown): string | undefined {
  const pgErr = err as { code?: string; cause?: { code?: string } };
  return pgErr.code ?? pgErr.cause?.code;
}

export async function findOwnedUpload(db: Database, userId: string, uploadId: string) {
  const [row] = await db
    .select({ upload: uploads, shop: shops })
    .from(uploads)
    .innerJoin(shops, eq(uploads.shopId, shops.id))
    .where(and(eq(uploads.id, uploadId), eq(shops.userId, userId)));
  return row ?? null;
}

export async function findOwnedAuditRun(db: Database, userId: string, auditId: string) {
  const [row] = await db
    .select({ run: auditRuns, upload: uploads })
    .from(auditRuns)
    .innerJoin(uploads, eq(auditRuns.uploadId, uploads.id))
    .innerJoin(shops, eq(uploads.shopId, shops.id))
    .where(and(eq(auditRuns.id, auditId), eq(shops.userId, userId)));
  return row ?? null;
}

export async function handleGetMyShop(ctx: Stage2Context, request: Request): Promise<Response> {
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const [shop] = await ctx.db.select().from(shops).where(eq(shops.userId, session.userId));
  if (!shop) return jsonOk({ shop: null, discountSkus: [] });

  const skus = await ctx.db.select().from(discountSkus).where(eq(discountSkus.shopId, shop.id));
  return jsonOk({ shop, discountSkus: skus });
}

export async function handleCreateShop(ctx: Stage2Context, request: Request): Promise<Response> {
  if (!isCsrfOriginValid(request, ctx.env)) return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const body = await parseJson(request, shopPayloadSchema);
  if (!body.ok) return body.response;

  try {
    const created = await ctx.db.transaction(async (tx) => {
      const [shop] = await tx.insert(shops).values({ userId: session.userId, platform: body.data.platform, category: body.data.category }).returning();
      const skuList = body.data.discountSkus ?? [];
      if (skuList.length > 0 && shop) {
        await tx.insert(discountSkus).values(skuList.map((s) => ({ shopId: shop.id, sku: s.sku, activeFrom: s.activeFrom })));
      }
      return shop;
    });
    return jsonOk({ shop: created }, 201);
  } catch (err: unknown) {
    if (getPgErrorCode(err) === "23505") return jsonError(409, "SHOP_ALREADY_EXISTS", "Akun ini sudah memiliki profil toko.");
    throw err;
  }
}

export async function handleUpdateShop(ctx: Stage2Context, request: Request, shopId: string): Promise<Response> {
  if (!isCsrfOriginValid(request, ctx.env)) return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const owned = await findOwnedShop(ctx.db, session.userId, shopId);
  if (!owned) return jsonError(404, "NOT_FOUND", "Toko tidak ditemukan.");

  const body = await parseJson(request, shopPayloadSchema);
  if (!body.ok) return body.response;

  const updated = await ctx.db.transaction(async (tx) => {
    const [shop] = await tx.update(shops).set({ platform: body.data.platform, category: body.data.category }).where(eq(shops.id, shopId)).returning();
    if (body.data.discountSkus !== undefined) {
      await tx.delete(discountSkus).where(eq(discountSkus.shopId, shopId));
      if (body.data.discountSkus.length > 0) {
        await tx.insert(discountSkus).values(body.data.discountSkus.map((s) => ({ shopId, sku: s.sku, activeFrom: s.activeFrom })));
      }
    }
    return shop;
  });
  return jsonOk({ shop: updated });
}

export async function handleListShopUploads(ctx: Stage2Context, request: Request, shopId: string): Promise<Response> {
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const owned = await findOwnedShop(ctx.db, session.userId, shopId);
  if (!owned) return jsonError(404, "NOT_FOUND", "Toko tidak ditemukan.");

  const rows = await ctx.db.select().from(uploads).where(eq(uploads.shopId, shopId)).orderBy(desc(uploads.createdAt));
  if (rows.length === 0) return jsonOk({ uploads: [] });

  const uploadIds = rows.map((r) => r.id);
  const runs = await ctx.db
    .select({ id: auditRuns.id, uploadId: auditRuns.uploadId, status: auditRuns.status, startedAt: auditRuns.startedAt })
    .from(auditRuns)
    .where(inArray(auditRuns.uploadId, uploadIds))
    .orderBy(desc(auditRuns.startedAt));

  const latestByUpload = new Map<string, { id: string; status: string }>();
  for (const run of runs) {
    if (!latestByUpload.has(run.uploadId)) {
      latestByUpload.set(run.uploadId, { id: run.id, status: run.status });
    }
  }

  return jsonOk({
    uploads: rows.map((r) => {
      const latest = latestByUpload.get(r.id);
      return { ...r, latestAuditId: latest?.id ?? null, latestAuditStatus: latest?.status ?? null };
    }),
  });
}

export async function handleUploadReport(ctx: Stage2Context, request: Request, shopId: string): Promise<Response> {
  if (!isCsrfOriginValid(request, ctx.env)) return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const owned = await findOwnedShop(ctx.db, session.userId, shopId);
  if (!owned) return jsonError(404, "NOT_FOUND", "Toko tidak ditemukan.");

  const readRes = await readBoundedUploadedFile(request);
  if (!readRes.ok) return jsonError(readRes.status, readRes.code, readRes.message);

  const valid = validateFileBeforeRead(readRes.fileName, readRes.buffer);
  if (!valid.ok) return jsonError(400, valid.code, valid.message);

  const uploadId = randomUUID();
  const fileHash = createHash("sha256").update(readRes.buffer).digest("hex");
  await mkdir(ctx.tempDir, { recursive: true });
  const tempPath = resolveSafeTempFilePath(ctx.tempDir, path.join(ctx.tempDir, `${uploadId}${valid.ext}`));
  if (!tempPath) return jsonError(500, "INTERNAL_ERROR", "Direktori sementara tidak valid.");

  await writeFile(tempPath, readRes.buffer);

  try {
    await runWithPgClientTransaction(ctx.pool, async (txDb, bossTxDb) => {
      await txDb.insert(uploads).values({ id: uploadId, shopId, fileName: readRes.fileName, fileHash, status: "uploaded" });
      const jobId = await sendParseUploadInTx(ctx.boss, { uploadId, filePath: tempPath, fileName: readRes.fileName }, bossTxDb);
      if (jobId) await txDb.update(uploads).set({ jobId }).where(eq(uploads.id, uploadId));
    });
    return jsonOk({ uploadId, status: "uploaded" }, 201);
  } catch (err: unknown) {
    await removeTempFileSafely(ctx.tempDir, tempPath);
    if (getPgErrorCode(err) === "23505") {
      return jsonError(409, "DUPLICATE_UPLOAD", "File yang sama sudah pernah diunggah untuk toko ini.");
    }
    return jsonError(503, "QUEUE_UNAVAILABLE", "Gagal memproses antrean unggahan. Silakan coba lagi.");
  }
}

export async function handleGetManualMapping(ctx: Stage2Context, request: Request, uploadId: string): Promise<Response> {
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const owned = await findOwnedUpload(ctx.db, session.userId, uploadId);
  if (!owned) return jsonError(404, "NOT_FOUND", "Unggahan tidak ditemukan.");
  if (owned.upload.status !== "needs_mapping") {
    return jsonError(409, "INVALID_UPLOAD_STATE", "Unggahan ini tidak memerlukan pemetaan manual.");
  }

  const fileName = owned.upload.fileName ?? `${uploadId}.xlsx`;
  const ext = detectFileExtension(fileName) ?? ".xlsx";
  const tempPath = resolveSafeTempFilePath(ctx.tempDir, path.join(ctx.tempDir, `${uploadId}${ext}`));
  if (!tempPath || !(await fileExists(tempPath))) {
    await ctx.db.update(uploads).set({ status: "failed" }).where(eq(uploads.id, uploadId));
    return jsonError(410, "TEMP_FILE_EXPIRED", "File sementara sudah dibersihkan. Silakan unggah ulang laporan Anda.");
  }

  const buffer = await readFile(tempPath);
  const inspected = await parseReport({ fileName, buffer });
  if (!inspected.ok && inspected.code === "MAPPING_REQUIRED") {
    return jsonOk({
      uploadId,
      fileName,
      status: owned.upload.status,
      missingFields: inspected.missingFields ?? [],
      detectedHeaders: inspected.detectedHeaders ?? [],
      suggestedMapping: inspected.suggestedMapping ?? {},
    });
  }
  return jsonError(409, "INVALID_UPLOAD_STATE", "Header laporan tidak lagi memerlukan pemetaan manual.");
}

export async function handleSaveManualMapping(ctx: Stage2Context, request: Request, uploadId: string): Promise<Response> {
  if (!isCsrfOriginValid(request, ctx.env)) return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const owned = await findOwnedUpload(ctx.db, session.userId, uploadId);
  if (!owned) return jsonError(404, "NOT_FOUND", "Unggahan tidak ditemukan.");
  if (owned.upload.status !== "needs_mapping") {
    return jsonError(409, "INVALID_UPLOAD_STATE", "Pemetaan manual hanya dapat disimpan untuk unggahan berstatus needs_mapping.");
  }

  const ext = detectFileExtension(owned.upload.fileName ?? "") ?? ".xlsx";
  const tempPath = resolveSafeTempFilePath(ctx.tempDir, path.join(ctx.tempDir, `${uploadId}${ext}`));
  if (!tempPath || !(await fileExists(tempPath))) {
    await ctx.db.update(uploads).set({ status: "failed" }).where(eq(uploads.id, uploadId));
    return jsonError(410, "TEMP_FILE_EXPIRED", "File sementara sudah dibersihkan. Silakan unggah ulang laporan Anda.");
  }

  const body = await parseJson(request, mappingPayloadSchema);
  if (!body.ok) return body.response;

  await runWithPgClientTransaction(ctx.pool, async (txDb, bossTxDb) => {
    if (body.data.saveForReuse) {
      const formatName = body.data.format ?? "custom";
      await txDb
        .insert(columnMappings)
        .values({ shopId: owned.shop.id, format: formatName, mapping: body.data.mapping })
        .onConflictDoUpdate({ target: [columnMappings.shopId, columnMappings.format], set: { mapping: body.data.mapping } });
    }
    const jobId = await sendParseUploadInTx(
      ctx.boss,
      { uploadId, filePath: tempPath, fileName: owned.upload.fileName ?? `${uploadId}${ext}`, manualMapping: body.data.mapping as ColumnMapping },
      bossTxDb,
    );
    if (jobId) await txDb.update(uploads).set({ jobId }).where(eq(uploads.id, uploadId));
  });

  return jsonOk({ uploadId, status: "queued" }, 202);
}

export async function handleTriggerReaudit(ctx: Stage2Context, request: Request, uploadId: string): Promise<Response> {
  if (!isCsrfOriginValid(request, ctx.env)) return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const owned = await findOwnedUpload(ctx.db, session.userId, uploadId);
  if (!owned) return jsonError(404, "NOT_FOUND", "Unggahan tidak ditemukan.");

  const res = await createAndEnqueueAuditRun(ctx.pool, ctx.boss, uploadId);
  if (!res.ok) {
    if (res.code === "AUDIT_ALREADY_IN_PROGRESS") {
      return jsonError(409, "AUDIT_ALREADY_IN_PROGRESS", "Audit untuk unggahan ini sedang dalam antrean atau berjalan.");
    }
    return jsonError(422, "MAPPING_REQUIRED", "Unggahan belum selesai diparse atau pemetaan kolom belum lengkap.");
  }
  return jsonOk({ auditId: res.auditId, status: res.status }, 202);
}

export async function handleGetAuditRun(ctx: Stage2Context, request: Request, auditId: string): Promise<Response> {
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const owned = await findOwnedAuditRun(ctx.db, session.userId, auditId);
  if (!owned) return jsonError(404, "NOT_FOUND", "Audit tidak ditemukan.");

  const rows = await ctx.db.select({ status: auditResults.status }).from(auditResults).where(eq(auditResults.runId, auditId));
  return jsonOk({
    auditId: owned.run.id,
    uploadId: owned.run.uploadId,
    status: owned.run.status,
    startedAt: owned.run.startedAt,
    finishedAt: owned.run.finishedAt,
    totalChecks: rows.length,
  });
}
