import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, auditResults, auditRuns, authRateLimits, createDb, promoteUserToAdmin, users, verifications, type DatabaseClient } from "@cek-potongan/db";
import { startWorker, type RunningWorker } from "@cek-potongan/worker";
import { DELETE as accountDelete } from "../../src/app/api/v1/account/route.js";
import { POST as adminPublishRulePost } from "../../src/app/api/v1/admin/fee-rules/[id]/publish/route.js";
import { GET as adminRulesGet, POST as adminRulesPost } from "../../src/app/api/v1/admin/fee-rules/route.js";
import { POST as auditExportPost } from "../../src/app/api/v1/audits/[id]/exports/route.js";
import { GET as auditResultsGet } from "../../src/app/api/v1/audits/[id]/results/route.js";
import { POST as loginPost } from "../../src/app/api/v1/auth/login/route.js";
import { POST as registerPost } from "../../src/app/api/v1/auth/register/route.js";
import { POST as resetPost } from "../../src/app/api/v1/auth/reset/route.js";
import { POST as verifyEmailPost } from "../../src/app/api/v1/auth/verify-email/route.js";
import { POST as shopUploadPost } from "../../src/app/api/v1/shops/[id]/uploads/route.js";
import { POST as shopsPost } from "../../src/app/api/v1/shops/route.js";
import { DELETE as uploadDelete } from "../../src/app/api/v1/uploads/[id]/route.js";
import { createAppAuth } from "../../src/server/auth/auth-instance.js";
import { createEmailSender, type EmailSender } from "../../src/server/email/sender.js";
import { setWebRuntimeForTests } from "../../src/server/runtime.js";
import { loadTestRules } from "../../../../packages/audit-engine/tests/helpers/testdata-loader.js";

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
  form.append("file", new File([Uint8Array.from(content)], fileName));
  return new Request(`${ORIGIN}/api/v1/shops/${shopId}/uploads`, { method: "POST", headers: { origin: ORIGIN, cookie, "x-real-ip": "10.2.0.1" }, body: form });
}

function extractCookie(res: Response): string {
  return res.headers.getSetCookie().map((c) => c.split(";")[0]).filter(Boolean).join("; ");
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function waitFor(check: () => Promise<boolean>, timeoutMs = 15000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Timed out waiting for Stage 3 condition");
}

describe.runIf(Boolean(DATABASE_URL))("apps/web Stage 3 (results, CSV/PDF export, delete upload/account, admin promotion)", () => {
  let client: DatabaseClient;
  let emailSender: EmailSender;
  let worker: RunningWorker;
  let tempDir: string;

  beforeAll(async () => {
    client = createDb(DATABASE_URL!);
    tempDir = await mkdtemp(path.join(os.tmpdir(), "cek-potongan-stage3-"));
    await client.pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
    await client.pool.query("DROP SCHEMA IF EXISTS drizzle CASCADE;");
    await client.pool.query("DROP SCHEMA IF EXISTS pgboss CASCADE;");
    await migrate(client.db, { migrationsFolder: MIGRATIONS_DIR });

    emailSender = createEmailSender({ NODE_ENV: "test" });
    const auth = createAppAuth({ db: client.db, emailSender, baseURL: ORIGIN, secret: "stage3-test-secret-with-at-least-32-characters-7777", isProduction: false });
    worker = await startWorker({
      connectionString: DATABASE_URL!,
      db: client.db,
      pool: client.pool,
      tempDir,
      logger: { log: () => undefined },
      autoEnqueueAudit: true,
      pollingIntervalSeconds: 0.5,
    });

    const env = { NODE_ENV: "test", APP_ORIGIN: ORIGIN, TRUSTED_IP_HEADER: "x-real-ip", ALLOW_ILLUSTRATIVE_RULES: "true" };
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

  async function registerVerifyLogin(name: string, email: string, ip: string, extraBody?: Record<string, unknown>): Promise<string> {
    await registerPost(makeJsonReq("/api/v1/auth/register", { name, email, password: "Password123!", ...extraBody }, "POST", { "x-real-ip": ip }));
    const msg = [...(emailSender.outbox ?? [])].reverse().find((m) => m.purpose === "verify_email" && m.to === email);
    const token = new URL(msg!.url).searchParams.get("token") ?? "";
    await verifyEmailPost(makeJsonReq("/api/v1/auth/verify-email", { token }, "POST", { "x-real-ip": ip }));
    const loginRes = await loginPost(makeJsonReq("/api/v1/auth/login", { email, password: "Password123!" }, "POST", { "x-real-ip": ip }));
    return extractCookie(loginRes);
  }

  it("ignores role:'admin' on signup, promotes admin via script, returns per-checkType results, exports CSV/PDF, and enforces 404 isolation", async () => {
    // Registration attempting role: "admin" MUST remain "seller".
    const cookieAdmin = await registerVerifyLogin("Calon Admin", "calonadmin@toko.id", "10.2.0.1", { role: "admin" });
    const [beforePromote] = await client.db.select({ role: users.role }).from(users).where(eq(users.email, "calonadmin@toko.id"));
    expect(beforePromote?.role).toBe("seller");
    expect((await adminRulesGet(new Request(`${ORIGIN}/api/v1/admin/fee-rules`, { headers: { cookie: cookieAdmin } }))).status).toBe(403);

    // Promote via dedicated script & verify admin access + publish draft rule.
    await promoteUserToAdmin(DATABASE_URL!, "calonadmin@toko.id");
    expect((await adminRulesGet(new Request(`${ORIGIN}/api/v1/admin/fee-rules`, { headers: { cookie: cookieAdmin } }))).status).toBe(200);

    const csvRules = await loadTestRules(path.join(DOCS_DIR, "aturan_uji.csv"));
    const skuList: Array<{ sku: string; activeFrom: string }> = [];
    for (const r of csvRules) {
      if (r.jenis === "sku_terdaftar_diskon") {
        skuList.push({ sku: r.kunci, activeFrom: r.berlakuMulai });
      } else {
        const isFixed = r.jenis.endsWith("_rupiah");
        const createRes = await adminRulesPost(
          makeJsonReq("/api/v1/admin/fee-rules", {
            platform: "shopee",
            feeType: r.jenis,
            category: "busana",
            rate: isFixed ? null : Number(r.nilai).toFixed(4),
            fixedAmount: isFixed ? Number.parseInt(r.nilai, 10) : null,
            validFrom: r.berlakuMulai,
            version: 1,
            sourceUrl: "https://example.com/rule",
            isIllustrative: true,
            publish: false,
          }, "POST", { cookie: cookieAdmin }),
        );
        expect(createRes.status).toBe(201);
        const { rule } = (await createRes.json()) as { rule: { id: string } };
        const pubRes = await adminPublishRulePost(makeJsonReq(`/api/v1/admin/fee-rules/${rule.id}/publish`, {}, "POST", { cookie: cookieAdmin }), { params: Promise.resolve({ id: rule.id }) });
        expect(pubRes.status).toBe(200);
      }
    }

    const cookieA = await registerVerifyLogin("Seller A", "sellera@toko.id", "10.2.0.2");
    const cookieB = await registerVerifyLogin("Seller B", "sellerb@toko.id", "10.2.0.3");

    const shopRes = await shopsPost(makeJsonReq("/api/v1/shops", { platform: "shopee", category: "busana", discountSkus: skuList }, "POST", { cookie: cookieA }));
    const { shop: shopA } = (await shopRes.json()) as { shop: { id: string } };

    process.env["ALLOW_ILLUSTRATIVE_RULES"] = "true";
    const xlsxBytes = new Uint8Array(await readFile(path.join(DOCS_DIR, "Income_sintetis_shopee.xlsx")));
    const upRes = await shopUploadPost(makeUploadReq(shopA.id, "Income_sintetis_shopee.xlsx", xlsxBytes, cookieA), { params: Promise.resolve({ id: shopA.id }) });
    const { uploadId } = (await upRes.json()) as { uploadId: string };

    let auditId = "";
    await waitFor(async () => {
      const runs = await client.db.select().from(auditRuns).where(eq(auditRuns.uploadId, uploadId));
      const done = runs.find((r) => r.status === "completed");
      if (done) {
        auditId = done.id;
        return true;
      }
      return false;
    });
    delete process.env["ALLOW_ILLUSTRATIVE_RULES"];

    // Server pagination & per-checkType diff summary (no cross-type sum!).
    const resPage = await auditResultsGet(new Request(`${ORIGIN}/api/v1/audits/${auditId}/results?status=selisih&page=1&limit=10`, { headers: { cookie: cookieA } }), { params: Promise.resolve({ id: auditId }) });
    expect(resPage.status).toBe(200);
    const body = (await resPage.json()) as {
      hasIllustrativeRules: boolean;
      summary: { totalRows: number; byCheckType: Array<{ checkType: string; totalDiff: number; meaning: string }> };
      pagination: { totalFiltered: number };
      items: Array<{ id: string }>;
    };
    expect(body.hasIllustrativeRules).toBe(true);
    expect(body.summary.totalRows).toBe(606);
    expect(body.items).toHaveLength(10);
    expect(body.pagination.totalFiltered).toBe(20);
    const totalEntry = body.summary.byCheckType.find((c) => c.checkType === "total");
    expect(totalEntry?.totalDiff).toBe(-1500);
    expect(totalEntry?.meaning).toContain("Negatif");

    // Cross-account 404 on results & exports.
    expect((await auditResultsGet(new Request(`${ORIGIN}/api/v1/audits/${auditId}/results`, { headers: { cookie: cookieB } }), { params: Promise.resolve({ id: auditId }) })).status).toBe(404);
    expect((await auditExportPost(makeJsonReq(`/api/v1/audits/${auditId}/exports`, { format: "csv" }, "POST", { cookie: cookieB }), { params: Promise.resolve({ id: auditId }) })).status).toBe(404);

    // Export CSV & PDF with illustrative notice (verify raw UTF-8 BOM bytes 0xEF 0xBB 0xBF since Response.text() strips BOM).
    const csvRes = await auditExportPost(makeJsonReq(`/api/v1/audits/${auditId}/exports`, { format: "csv", resultIds: [body.items[0]!.id] }, "POST", { cookie: cookieA }), { params: Promise.resolve({ id: auditId }) });
    expect(csvRes.status).toBe(200);
    const csvBytes = new Uint8Array(await csvRes.arrayBuffer());
    expect(Array.from(csvBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const csvText = new TextDecoder("utf-8", { ignoreBOM: true }).decode(csvBytes);
    expect(csvText).toContain("TARIF ILUSTRATIF");

    const pdfRes = await auditExportPost(makeJsonReq(`/api/v1/audits/${auditId}/exports`, { format: "pdf", resultIds: [body.items[0]!.id] }, "POST", { cookie: cookieA }), { params: Promise.resolve({ id: auditId }) });
    expect(pdfRes.status).toBe(200);
    const pdfBuf = new Uint8Array(await pdfRes.arrayBuffer());
    expect(new TextDecoder("latin1").decode(pdfBuf.slice(0, 5))).toBe("%PDF-");

    // Delete upload cancels/cleans cleanly and logs upload_deleted.
    const delUpRes = await uploadDelete(makeJsonReq(`/api/v1/uploads/${uploadId}`, {}, "DELETE", { cookie: cookieA }), { params: Promise.resolve({ id: uploadId }) });
    expect(delUpRes.status).toBe(200);
    expect(await client.db.select().from(auditResults).where(eq(auditResults.runId, auditId))).toHaveLength(0);
  });

  it("requires password on account delete, cleans verifications & rate limits without wildcard collision (_ vs x), and deletes temp files after commit", async () => {
    const cookieWildcard = await registerVerifyLogin("Wildcard User", "a_b@toko.id", "10.2.1.1");
    const cookieSibling = await registerVerifyLogin("Sibling User", "axb@toko.id", "10.2.1.2");

    // Create reset tokens (rows in verifications) AND rate-limit rows for BOTH a_b@toko.id and axb@toko.id.
    await resetPost(makeJsonReq("/api/v1/auth/reset", { email: "a_b@toko.id" }, "POST", { "x-real-ip": "10.2.1.1" }));
    await resetPost(makeJsonReq("/api/v1/auth/reset", { email: "axb@toko.id" }, "POST", { "x-real-ip": "10.2.1.2" }));

    const [userWildcard] = await client.db.select().from(users).where(eq(users.email, "a_b@toko.id"));
    const [userSibling] = await client.db.select().from(users).where(eq(users.email, "axb@toko.id"));
    expect(await client.db.select().from(verifications).where(eq(verifications.value, userWildcard!.id))).toHaveLength(1);
    expect(await client.db.select().from(verifications).where(eq(verifications.value, userSibling!.id))).toHaveLength(1);

    // Create an upload in needs_mapping so a temp file exists on disk for a_b@toko.id.
    const shopRes = await shopsPost(makeJsonReq("/api/v1/shops", { platform: "shopee", category: "busana" }, "POST", { cookie: cookieWildcard }));
    const { shop } = (await shopRes.json()) as { shop: { id: string } };
    const customCsv = new TextEncoder().encode("ID Transaksi,Harga Produk\nX1,1000\n");
    const upRes = await shopUploadPost(makeUploadReq(shop.id, "keep.csv", customCsv, cookieWildcard), { params: Promise.resolve({ id: shop.id }) });
    const { uploadId } = (await upRes.json()) as { uploadId: string };
    const tempFilePath = path.join(tempDir, `${uploadId}.csv`);

    // Wrong password -> 401 and temp file remains intact.
    const wrongPass = await accountDelete(makeJsonReq("/api/v1/account", { password: "WrongPassword!" }, "DELETE", { cookie: cookieWildcard }));
    expect(wrongPass.status).toBe(401);

    // Correct password -> deletes account, verifications, rate limits, temp file, and preserves sibling axb@toko.id!
    const okDel = await accountDelete(makeJsonReq("/api/v1/account", { password: "Password123!" }, "DELETE", { cookie: cookieWildcard }));
    expect(okDel.status).toBe(200);

    expect(await fileExists(tempFilePath)).toBe(false);
    expect(await client.db.select().from(users).where(eq(users.id, userWildcard!.id))).toHaveLength(0);
    expect(await client.db.select().from(verifications).where(eq(verifications.value, userWildcard!.id))).toHaveLength(0);
    expect(await client.db.select().from(verifications).where(eq(verifications.value, userSibling!.id))).toHaveLength(1);

    const wildcardRates = await client.db.select().from(authRateLimits).where(sql`right(${authRateLimits.key}, length(':a_b@toko.id')) = ':a_b@toko.id'`);
    const siblingRates = await client.db.select().from(authRateLimits).where(sql`right(${authRateLimits.key}, length(':axb@toko.id')) = ':axb@toko.id'`);
    expect(wildcardRates).toHaveLength(0);
    expect(siblingRates.length).toBeGreaterThan(0);

    // Verify account_deleted logged with user_id = NULL and delete_account:user:<id> rate limit key cleaned up.
    const delLogs = await client.db.select().from(auditLogs).where(eq(auditLogs.action, "account_deleted"));
    expect(delLogs.some((l) => l.userId === null)).toBe(true);
    expect(await client.db.select().from(authRateLimits).where(eq(authRateLimits.key, `delete_account:user:${userWildcard!.id}`))).toHaveLength(0);

    // Rate limit on DELETE /api/v1/account is keyed by userId regardless of rotating IPs (5 wrong attempts -> 6th returns 429).
    for (let i = 0; i < 5; i += 1) {
      const fail = await accountDelete(makeJsonReq("/api/v1/account", { password: "Wrong!" }, "DELETE", { cookie: cookieSibling, "x-real-ip": `10.9.0.${i + 1}` }));
      expect(fail.status).toBe(401);
    }
    const blocked = await accountDelete(makeJsonReq("/api/v1/account", { password: "Password123!" }, "DELETE", { cookie: cookieSibling, "x-real-ip": "10.9.0.99" }));
    expect(blocked.status).toBe(429);

    // Deleting a@x.com must NOT delete ba@x.com rate-limit keys.
    const cookieShort = await registerVerifyLogin("User A", "a@x.com", "10.2.2.1");
    await registerVerifyLogin("User BA", "ba@x.com", "10.2.2.2");
    await resetPost(makeJsonReq("/api/v1/auth/reset", { email: "a@x.com" }, "POST", { "x-real-ip": "10.2.2.1" }));
    await resetPost(makeJsonReq("/api/v1/auth/reset", { email: "ba@x.com" }, "POST", { "x-real-ip": "10.2.2.2" }));

    const delShort = await accountDelete(makeJsonReq("/api/v1/account", { password: "Password123!" }, "DELETE", { cookie: cookieShort, "x-real-ip": "10.2.2.1" }));
    expect(delShort.status).toBe(200);

    const aRates = await client.db.select().from(authRateLimits).where(sql`right(${authRateLimits.key}, length(':a@x.com')) = ':a@x.com'`);
    const baRates = await client.db.select().from(authRateLimits).where(sql`right(${authRateLimits.key}, length(':ba@x.com')) = ':ba@x.com'`);
    expect(aRates).toHaveLength(0);
    expect(baRates.length).toBeGreaterThan(0);
  });
});
