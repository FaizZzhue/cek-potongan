import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type PgBoss from "pg-boss";
import type { Pool, PoolClient } from "pg";
import * as dbSchema from "@cek-potongan/db";
import { auditRuns, discountSkus, shops, uploads, type Database } from "@cek-potongan/db";
import { QUEUE_PARSE_UPLOAD, QUEUE_RUN_AUDIT, type ParseUploadPayload } from "./types.js";

export interface PgBossTxDb {
  executeSql(text: string, values: unknown[]): Promise<{ rows: unknown[] }>;
}

export function createPgBossTxAdapter(client: PoolClient): PgBossTxDb {
  return {
    async executeSql(text: string, values: unknown[]) {
      const res = await client.query(text, values);
      return { rows: res.rows };
    },
  };
}

export async function runWithPgClientTransaction<T>(
  pool: Pool,
  fn: (txDb: Database, bossTxDb: PgBossTxDb) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const txDb = drizzle(client, { schema: dbSchema });
    const bossTxDb = createPgBossTxAdapter(client);
    const result = await fn(txDb, bossTxDb);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function sendParseUploadInTx(boss: PgBoss, payload: ParseUploadPayload, bossTxDb?: PgBossTxDb): Promise<string | null> {
  return boss.send(QUEUE_PARSE_UPLOAD, payload, { singletonKey: payload.uploadId, ...(bossTxDb ? { db: bossTxDb } : {}) });
}

export type CreateAuditRunResult =
  | { readonly ok: true; readonly auditId: string; readonly status: "queued" }
  | { readonly ok: false; readonly code: "UPLOAD_NOT_PARSED" | "AUDIT_ALREADY_IN_PROGRESS" | "SHOP_NOT_FOUND" };

export async function createAndEnqueueAuditRunInTx(
  txDb: Database,
  boss: PgBoss,
  uploadId: string,
  bossTxDb?: PgBossTxDb,
): Promise<CreateAuditRunResult> {
  const [upload] = await txDb.select().from(uploads).where(eq(uploads.id, uploadId));
  if (!upload || upload.status !== "parsed") return { ok: false, code: "UPLOAD_NOT_PARSED" };

  const [shop] = await txDb.select().from(shops).where(eq(shops.id, upload.shopId));
  if (!shop) return { ok: false, code: "SHOP_NOT_FOUND" };

  const skus = await txDb.select({ sku: discountSkus.sku, activeFrom: discountSkus.activeFrom }).from(discountSkus).where(eq(discountSkus.shopId, shop.id));
  skus.sort((a, b) => a.sku.localeCompare(b.sku) || a.activeFrom.localeCompare(b.activeFrom));

  let createdRun: { id: string } | undefined;
  try {
    const [inserted] = await txDb
      .insert(auditRuns)
      .values({ uploadId, status: "queued", configSnapshot: { platform: shop.platform, category: shop.category, discountSkus: skus } })
      .returning({ id: auditRuns.id });
    createdRun = inserted;
  } catch (err: unknown) {
    const pgErr = err as { code?: string; cause?: { code?: string } };
    if (pgErr.code === "23505" || pgErr.cause?.code === "23505") {
      return { ok: false, code: "AUDIT_ALREADY_IN_PROGRESS" };
    }
    throw err;
  }

  if (!createdRun) return { ok: false, code: "AUDIT_ALREADY_IN_PROGRESS" };
  const jobId = await boss.send(QUEUE_RUN_AUDIT, { auditRunId: createdRun.id }, { singletonKey: createdRun.id, ...(bossTxDb ? { db: bossTxDb } : {}) });
  if (jobId) {
    await txDb.update(auditRuns).set({ jobId }).where(eq(auditRuns.id, createdRun.id));
  }
  return { ok: true, auditId: createdRun.id, status: "queued" };
}

export async function createAndEnqueueAuditRun(pool: Pool, boss: PgBoss, uploadId: string): Promise<CreateAuditRunResult> {
  return runWithPgClientTransaction(pool, (txDb, bossTxDb) => createAndEnqueueAuditRunInTx(txDb, boss, uploadId, bossTxDb));
}
