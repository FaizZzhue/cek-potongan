import { mkdtemp, readFile, rm, unlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditResults, auditRuns, createDb, feeRules, orderLines, uploads, type DatabaseClient } from "@cek-potongan/db";
import { startWorker, type RunningWorker } from "@cek-potongan/worker";
import { GET as auditGet } from "../../src/app/api/v1/audits/[id]/route.js";
import { POST as loginPost } from "../../src/app/api/v1/auth/login/route.js";
import { POST as registerPost } from "../../src/app/api/v1/auth/register/route.js";
import { POST as verifyEmailPost } from "../../src/app/api/v1/auth/verify-email/route.js";
import { PATCH as shopPatch } from "../../src/app/api/v1/shops/[id]/route.js";
import { GET as shopUploadsGet, POST as shopUploadPost } from "../../src/app/api/v1/shops/[id]/uploads/route.js";
import { POST as shopsPost } from "../../src/app/api/v1/shops/route.js";
import { POST as uploadAuditPost } from "../../src/app/api/v1/uploads/[id]/audits/route.js";
import { GET as uploadMappingGet, PUT as uploadMappingPut } from "../../src/app/api/v1/uploads/[id]/mapping/route.js";
import { createAppAuth } from "../../src/server/auth/auth-instance.js";
import { createEmailSender, type EmailSender } from "../../src/server/email/sender.js";
import { setWebRuntimeForTests } from "../../src/server/runtime.js";
import { loadExpectedAnswers, loadTestRules } from "../../../../packages/audit-engine/tests/helpers/testdata-loader.js";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DOCS_DIR = path.resolve(CURRENT_DIR, "../../../../docs");
const MIGRATIONS_DIR = path.resolve(CURRENT_DIR, "../../../../packages/db/drizzle");
const DATABASE_URL = process.env["DATABASE_URL"];
const ORIGIN = "http://localhost:3000";

function makeJsonReq(urlPath: string, body: unknown, method = "POST", extraHeaders?: Record<string, string>): Request {
  return new Request(`${ORIGIN}${urlPath}`, {
    method,
    headers: { "content-type": "application/json", origin: ORIGIN, ...extraHeaders },
    body: JSON.stringify(body),
  });
}

function makeUploadReq(shopId: string, fileName: string, content: Uint8Array, cookie: string): Request {
  const form = new FormData();
  const safeBytes = Uint8Array.from(content);
  form.append("file", new File([safeBytes], fileName));
  return new Request(`${ORIGIN}/api/v1/shops/${shopId}/uploads`, {
    method: "POST",
    headers: { origin: ORIGIN, cookie, "x-real-ip": "10.1.0.1" },
    body: form,
  });
}

function extractCookie(res: Response): string {
  return res.headers.getSetCookie().map((c) => c.split(";")[0]).filter(Boolean).join("; ");
}

async function waitFor(check: () => Promise<boolean>, timeoutMs = 15000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Timed out waiting for Stage 2 E2E condition");
}

describe.runIf(Boolean(DATABASE_URL))("apps/web Stage 2 E2E (register -> shop -> upload -> server-side audit -> 606 rows)", () => {
  let client: DatabaseClient;
  let emailSender: EmailSender;
  let worker: RunningWorker;
  let tempDir: string;

  beforeAll(async () => {
    client = createDb(DATABASE_URL!);
    tempDir = await mkdtemp(path.join(os.tmpdir(), "cek-potongan-stage2-"));
    await client.pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
    await client.pool.query("DROP SCHEMA IF EXISTS drizzle CASCADE;");
    await client.pool.query("DROP SCHEMA IF EXISTS pgboss CASCADE;");
    await migrate(client.db, { migrationsFolder: MIGRATIONS_DIR });

    emailSender = createEmailSender({ NODE_ENV: "test" });
    const auth = createAppAuth({
      db: client.db,
      emailSender,
      baseURL: ORIGIN,
      secret: "stage2-test-secret-with-at-least-32-characters-9999",
      isProduction: false,
    });

    worker = await startWorker({
      connectionString: DATABASE_URL!,
      db: client.db,
      pool: client.pool,
      tempDir,
      logger: { log: () => undefined },
      autoEnqueueAudit: true,
      pollingIntervalSeconds: 0.5,
    });

    const env = { NODE_ENV: "test", APP_ORIGIN: ORIGIN, TRUSTED_IP_HEADER: "x-real-ip" };
    setWebRuntimeForTests({
      dbClient: client,
      emailSender,
      auth,
      boss: worker.boss,
      tempDir,
      serviceContext: { db: client.db, auth, env },
      stage2Context: { db: client.db, pool: client.pool, boss: worker.boss, auth, tempDir, env },
    });
  });

  afterAll(async () => {
    setWebRuntimeForTests(null);
    if (worker) await worker.stop();
    if (client) await client.close();
    if (tempDir) await rm(tempDir, { recursive: true, force: true });
  });

  async function registerVerifyLogin(name: string, email: string, ip: string): Promise<string> {
    await registerPost(makeJsonReq("/api/v1/auth/register", { name, email, password: "Password123!" }, "POST", { "x-real-ip": ip }));
    const msg = [...(emailSender.outbox ?? [])].reverse().find((m) => m.purpose === "verify_email" && m.to === email);
    const token = new URL(msg!.url).searchParams.get("token") ?? "";
    await verifyEmailPost(makeJsonReq("/api/v1/auth/verify-email", { token }, "POST", { "x-real-ip": ip }));
    const loginRes = await loginPost(makeJsonReq("/api/v1/auth/login", { email, password: "Password123!" }, "POST", { "x-real-ip": ip }));
    expect(loginRes.status).toBe(200);
    return extractCookie(loginRes);
  }

  it("completes E2E without calling POST /audits for first audit (606/606), supports re-audit & double-click protection, re-upload after failed, streaming 10 MB limit, manual mapping expiry, and 404 isolation", async () => {
    const cookieA = await registerVerifyLogin("Penjual A", "penjuala@toko.id", "10.1.0.1");
    const cookieB = await registerVerifyLogin("Penjual B", "penjualb@toko.id", "10.1.0.2");

    // Seed published fee_rules from docs/aturan_uji.csv (no illustrative flag).
    const csvRules = await loadTestRules(path.join(DOCS_DIR, "aturan_uji.csv"));
    const skuList: Array<{ sku: string; activeFrom: string }> = [];
    for (const r of csvRules) {
      if (r.jenis === "sku_terdaftar_diskon") {
        skuList.push({ sku: r.kunci, activeFrom: r.berlakuMulai });
      } else {
        const isFixed = r.jenis.endsWith("_rupiah");
        await client.db.insert(feeRules).values({
          platform: "shopee",
          feeType: r.jenis,
          category: "busana",
          rate: isFixed ? null : Number(r.nilai).toFixed(4),
          fixedAmount: isFixed ? Number.parseInt(r.nilai, 10) : null,
          validFrom: r.berlakuMulai,
          version: 1,
          sourceUrl: "https://example.com/rule",
          publishedAt: new Date("2026-10-25T00:00:00Z"),
        });
      }
    }

    // 1. Create shop A via Route Handler.
    const createShopRes = await shopsPost(makeJsonReq("/api/v1/shops", { platform: "shopee", category: "busana", discountSkus: skuList }, "POST", { cookie: cookieA }));
    expect(createShopRes.status).toBe(201);
    const { shop: shopA } = (await createShopRes.json()) as { shop: { id: string } };

    // 2. Upload docs/Income_sintetis_shopee.xlsx -> worker parses AND creates/runs first audit automatically (NO POST /audits call!).
    const xlsxBytes = new Uint8Array(await readFile(path.join(DOCS_DIR, "Income_sintetis_shopee.xlsx")));
    const uploadRes = await shopUploadPost(makeUploadReq(shopA.id, "Income_sintetis_shopee.xlsx", xlsxBytes, cookieA), { params: Promise.resolve({ id: shopA.id }) });
    expect(uploadRes.status).toBe(201);
    const { uploadId } = (await uploadRes.json()) as { uploadId: string };

    let firstAuditId = "";
    await waitFor(async () => {
      const runs = await client.db.select().from(auditRuns).where(eq(auditRuns.uploadId, uploadId));
      const done = runs.find((r) => r.status === "completed");
      if (done) {
        firstAuditId = done.id;
        return true;
      }
      return false;
    });

    const expected = await loadExpectedAnswers(path.join(DOCS_DIR, "kunci_jawaban.csv"));
    const savedRows = await client.db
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
      .where(eq(auditResults.runId, firstAuditId));

    expect(savedRows).toHaveLength(606);
    const sortKey = (x: { noPesanan: string; pemeriksaan: string }) => `${x.noPesanan}|${x.pemeriksaan}`;
    expect([...savedRows].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))).toEqual(
      [...expected].sort((a, b) => sortKey(a).localeCompare(sortKey(b))),
    );

    // Duplicate active upload is rejected with 409.
    const dupUpload = await shopUploadPost(makeUploadReq(shopA.id, "Income_sintetis_shopee.xlsx", xlsxBytes, cookieA), { params: Promise.resolve({ id: shopA.id }) });
    expect(dupUpload.status).toBe(409);

    // 3. Re-audit via POST /audits returns auditId (not auditID), and double-click is rejected 409.
    const reaudit1 = await uploadAuditPost(makeJsonReq(`/api/v1/uploads/${uploadId}/audits`, {}, "POST", { cookie: cookieA }), { params: Promise.resolve({ id: uploadId }) });
    expect(reaudit1.status).toBe(202);
    const reauditBody = (await reaudit1.json()) as { auditId?: string; auditID?: string; status: string };
    expect(reauditBody.auditId).toBeDefined();
    expect(reauditBody.auditID).toBeUndefined();
    expect(reauditBody.status).toBe("queued");

    const doubleClick = await uploadAuditPost(makeJsonReq(`/api/v1/uploads/${uploadId}/audits`, {}, "POST", { cookie: cookieA }), { params: Promise.resolve({ id: uploadId }) });
    expect(doubleClick.status).toBe(409);

    // 4. Re-uploading same file after prior failed upload succeeds.
    const [failedUp] = await client.db.insert(uploads).values({ shopId: shopA.id, fileName: "retry.csv", fileHash: "same-failed-hash", status: "failed" }).returning();
    expect(failedUp?.status).toBe("failed");
    const [reUp] = await client.db.insert(uploads).values({ shopId: shopA.id, fileName: "retry.csv", fileHash: "same-failed-hash", status: "uploaded" }).returning();
    expect(reUp?.status).toBe("uploaded");

    // 5. Streaming 10 MB limit aborts BEFORE reading full stream into memory.
    let chunksGenerated = 0;
    const hugeStream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksGenerated += 1;
        if (chunksGenerated > 40) {
          controller.close();
          return;
        }
        controller.enqueue(new Uint8Array(512 * 1024));
      },
    });
    const streamReq = new Request(`${ORIGIN}/api/v1/shops/${shopA.id}/uploads`, {
      method: "POST",
      headers: { origin: ORIGIN, cookie: cookieA, "content-type": "multipart/form-data; boundary=----test" },
      body: hugeStream,
      duplex: "half",
    } as RequestInit);
    const hugeRes = await shopUploadPost(streamReq, { params: Promise.resolve({ id: shopA.id }) });
    expect(hugeRes.status).toBe(413);
    expect(chunksGenerated).toBeLessThan(30);

    // 6. Manual mapping only accepted when needs_mapping & temp file exists; missing file returns 410.
    const customCsv = new TextEncoder().encode(
      "ID Transaksi,Kode SKU,Waktu Pesanan Dibuat,Harga Produk,Potongan Admin Asing,Biaya Proses Pesanan,Total Penghasilan,Username (Pembeli)\nORD-M1,BJU-01,2026-11-05,85000,-3400,-1250,80350,rahasia_1\n",
    );
    const mapUpRes = await shopUploadPost(makeUploadReq(shopA.id, "custom.csv", customCsv, cookieA), { params: Promise.resolve({ id: shopA.id }) });
    expect(mapUpRes.status).toBe(201);
    const { uploadId: mapUploadId } = (await mapUpRes.json()) as { uploadId: string };
    await waitFor(async () => {
      const [u] = await client.db.select({ status: uploads.status }).from(uploads).where(eq(uploads.id, mapUploadId));
      return u?.status === "needs_mapping";
    });

    // Browser GET /api/v1/uploads/[id]/mapping returns detected headers (without PII) & missingFields; User B gets 404.
    const mapMetaRes = await uploadMappingGet(new Request(`${ORIGIN}/api/v1/uploads/${mapUploadId}/mapping`, { headers: { cookie: cookieA } }), { params: Promise.resolve({ id: mapUploadId }) });
    expect(mapMetaRes.status).toBe(200);
    const mapMeta = (await mapMetaRes.json()) as { missingFields: string[]; detectedHeaders: string[] };
    expect(mapMeta.missingFields).toEqual(["noPesanan", "biayaAdministrasi"]);
    expect(mapMeta.detectedHeaders).toContain("ID Transaksi");
    expect(mapMeta.detectedHeaders).not.toContain("Username (Pembeli)");
    expect((await uploadMappingGet(new Request(`${ORIGIN}/api/v1/uploads/${mapUploadId}/mapping`, { headers: { cookie: cookieB } }), { params: Promise.resolve({ id: mapUploadId }) })).status).toBe(404);

    const mapSubmit = await uploadMappingPut(
      makeJsonReq(`/api/v1/uploads/${mapUploadId}/mapping`, { format: "custom_v1", saveForReuse: true, mapping: { noPesanan: "ID Transaksi", biayaAdministrasi: "Potongan Admin Asing" } }, "PUT", { cookie: cookieA }),
      { params: Promise.resolve({ id: mapUploadId }) },
    );
    expect(mapSubmit.status).toBe(202);
    await waitFor(async () => {
      const runs = await client.db.select().from(auditRuns).where(eq(auditRuns.uploadId, mapUploadId));
      return runs.some((r) => r.status === "completed");
    });

    // Missing temp file on needs_mapping -> 410 TEMP_FILE_EXPIRED.
    const expiredCsv = new TextEncoder().encode(
      "ID Transaksi,Kode SKU,Waktu Pesanan Dibuat,Harga Produk,Potongan Admin Asing,Biaya Proses Pesanan,Total Penghasilan\nORD-M2,BJU-01,2026-11-05,85000,-3400,-1250,80350\n",
    );
    const expUpRes = await shopUploadPost(makeUploadReq(shopA.id, "expired.csv", expiredCsv, cookieA), { params: Promise.resolve({ id: shopA.id }) });
    const { uploadId: expUploadId } = (await expUpRes.json()) as { uploadId: string };
    await waitFor(async () => {
      const [u] = await client.db.select({ status: uploads.status }).from(uploads).where(eq(uploads.id, expUploadId));
      return u?.status === "needs_mapping";
    });
    await unlink(path.join(tempDir, `${expUploadId}.csv`));
    const expMapRes = await uploadMappingPut(
      makeJsonReq(`/api/v1/uploads/${expUploadId}/mapping`, { format: "custom_v1", mapping: { noPesanan: "ID Transaksi", biayaAdministrasi: "Potongan Admin Asing" } }, "PUT", { cookie: cookieA }),
      { params: Promise.resolve({ id: expUploadId }) },
    );
    expect(expMapRes.status).toBe(410);

    // 7. Cross-account 404 on ALL Stage 2 endpoints by User B.
    expect((await shopPatch(makeJsonReq(`/api/v1/shops/${shopA.id}`, { platform: "shopee", category: "hack" }, "PATCH", { cookie: cookieB }), { params: Promise.resolve({ id: shopA.id }) })).status).toBe(404);
    expect((await shopUploadsGet(new Request(`${ORIGIN}/api/v1/shops/${shopA.id}/uploads`, { headers: { cookie: cookieB } }), { params: Promise.resolve({ id: shopA.id }) })).status).toBe(404);
    expect((await shopUploadPost(makeUploadReq(shopA.id, "hack.csv", customCsv, cookieB), { params: Promise.resolve({ id: shopA.id }) })).status).toBe(404);
    expect((await uploadMappingPut(makeJsonReq(`/api/v1/uploads/${uploadId}/mapping`, { format: "x", mapping: { noPesanan: "A" } }, "PUT", { cookie: cookieB }), { params: Promise.resolve({ id: uploadId }) })).status).toBe(404);
    expect((await uploadAuditPost(makeJsonReq(`/api/v1/uploads/${uploadId}/audits`, {}, "POST", { cookie: cookieB }), { params: Promise.resolve({ id: uploadId }) })).status).toBe(404);
    expect((await auditGet(new Request(`${ORIGIN}/api/v1/audits/${firstAuditId}`, { headers: { cookie: cookieB } }), { params: Promise.resolve({ id: firstAuditId }) })).status).toBe(404);
  });
});
