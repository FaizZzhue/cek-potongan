import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditRuns, createDb, runLocalMigrations, seedIllustrativeRules, type DatabaseClient } from "@cek-potongan/db";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(CURRENT_DIR, "../../../..");
const WEB_DIR = path.resolve(REPO_ROOT, "apps/web");
const DOCS_DIR = path.resolve(REPO_ROOT, "docs");
const TSX_CLI = path.resolve(REPO_ROOT, "node_modules/tsx/dist/cli.mjs");
const NEXT_BIN = path.resolve(REPO_ROOT, "node_modules/next/dist/bin/next");
const WORKER_CLI = path.resolve(REPO_ROOT, "apps/worker/src/cli.ts");
const DATABASE_URL = process.env["DATABASE_URL"];

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        server.close(() => reject(new Error("Failed to allocate port")));
        return;
      }
      const port = addr.port;
      server.close(() => resolve(port));
    });
  });
}

async function waitForCondition(check: () => Promise<boolean>, timeoutMs: number, label: string): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for: ${label}`);
}

async function stopChildProcess(child: ChildProcess | undefined): Promise<void> {
  if (!child || child.exitCode !== null || !child.pid) return;
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {
      child.kill("SIGKILL");
    }
    return;
  }
  child.kill("SIGTERM");
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => { child.kill("SIGKILL"); resolve(); }, 5000);
    child.once("exit", () => { clearTimeout(timer); resolve(); });
  });
}

function extractCookieHeader(res: Response): string {
  return res.headers.getSetCookie().map((c) => c.split(";")[0]).filter(Boolean).join("; ");
}

describe.runIf(Boolean(DATABASE_URL))("two-process real HTTP smoke test (web + worker -> 606 results)", () => {
  let client: DatabaseClient;
  let tempDir = "";
  let workerProc: ChildProcess | undefined;
  let webProc: ChildProcess | undefined;

  beforeAll(async () => {
    client = createDb(DATABASE_URL!);
    await client.pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
    await client.pool.query("DROP SCHEMA IF EXISTS drizzle CASCADE;");
    await client.pool.query("DROP SCHEMA IF EXISTS pgboss CASCADE;");
    await runLocalMigrations(DATABASE_URL!);
    await seedIllustrativeRules(DATABASE_URL!, { ALLOW_ILLUSTRATIVE_RULES: "true" });
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cek-potongan-smoke-"));
  });

  afterAll(async () => {
    await stopChildProcess(webProc);
    await stopChildProcess(workerProc);
    if (tempDir) await fs.rm(tempDir, { recursive: true, force: true });
    if (client) await client.close();
  });

  it("runs web and worker as two separate processes over HTTP until 606 audit results are stored", async () => {
    const port = await getFreePort();
    const origin = `http://127.0.0.1:${port}`;
    const sharedEnv: NodeJS.ProcessEnv = {
      ...process.env,
      DATABASE_URL: DATABASE_URL!,
      TEMP_UPLOAD_DIR: tempDir,
      ALLOW_ILLUSTRATIVE_RULES: "true",
      APP_ORIGIN: origin,
      WORKER_POLL_INTERVAL_SECONDS: "0.5",
    };

    let workerOut = "";
    workerProc = spawn(process.execPath, [TSX_CLI, WORKER_CLI], { cwd: REPO_ROOT, env: sharedEnv, stdio: ["ignore", "pipe", "pipe"] });
    workerProc.stdout?.on("data", (chunk: Buffer) => { workerOut += chunk.toString("utf8"); });
    workerProc.stderr?.on("data", (chunk: Buffer) => { workerOut += chunk.toString("utf8"); });

    let webOut = "";
    webProc = spawn(process.execPath, [NEXT_BIN, "dev", "-H", "127.0.0.1", "-p", String(port)], {
      cwd: WEB_DIR,
      env: { ...sharedEnv, NODE_ENV: "development" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    webProc.stdout?.on("data", (chunk: Buffer) => { webOut += chunk.toString("utf8"); });
    webProc.stderr?.on("data", (chunk: Buffer) => { webOut += chunk.toString("utf8"); });

    await Promise.all([
      waitForCondition(async () => workerOut.includes("worker.started"), 60_000, `worker.started (out=${workerOut.slice(0, 300)})`),
      waitForCondition(async () => {
        try {
          const res = await fetch(`${origin}/`);
          return res.status === 200;
        } catch {
          return false;
        }
      }, 60_000, `web HTTP 200 (out=${webOut.slice(0, 300)})`),
    ]);

    // Verify development CSP allows unsafe-eval for next dev while keeping frame-ancestors 'none'.
    const homeRes = await fetch(`${origin}/`);
    expect(homeRes.headers.get("content-security-policy")).toContain("'unsafe-eval'");
    expect(homeRes.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");

    const email = "smoke@toko.id";
    const password = "PasswordAman123!";
    const regRes = await fetch(`${origin}/api/v1/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ name: "Penjual Smoke", email, password }),
    });
    expect(regRes.status).toBe(200);

    let verifyUrl = "";
    await waitForCondition(async () => {
      const match = webOut.match(/\[DEV EMAIL\] purpose=verify_email to=smoke@toko\.id url=(\S+)/);
      if (match?.[1]) { verifyUrl = match[1]; return true; }
      return false;
    }, 10_000, "dev email verification link in web stdout");

    const token = new URL(verifyUrl).searchParams.get("token");
    expect(token).toBeTruthy();

    const verifyRes = await fetch(`${origin}/api/v1/auth/verify-email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ token }),
    });
    expect(verifyRes.status).toBe(200);

    const loginRes = await fetch(`${origin}/api/v1/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ email, password }),
    });
    expect(loginRes.status).toBe(200);
    const cookie = extractCookieHeader(loginRes);
    expect(cookie).toContain("better-auth.session_token=");

    const shopRes = await fetch(`${origin}/api/v1/shops`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, cookie },
      body: JSON.stringify({
        platform: "shopee",
        category: "busana",
        discountSkus: [
          { sku: "BJU-01", activeFrom: "2026-11-05" },
          { sku: "BJU-02", activeFrom: "2026-11-05" },
          { sku: "TAS-01", activeFrom: "2026-11-05" },
        ],
      }),
    });
    expect(shopRes.status).toBe(201);
    const { shop } = (await shopRes.json()) as { shop: { id: string } };

    const xlsxBytes = new Uint8Array(await fs.readFile(path.join(DOCS_DIR, "Income_sintetis_shopee.xlsx")));
    const form = new FormData();
    form.append("file", new Blob([xlsxBytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "Income_sintetis_shopee.xlsx");
    const uploadRes = await fetch(`${origin}/api/v1/shops/${shop.id}/uploads`, {
      method: "POST",
      headers: { origin, cookie },
      body: form,
    });
    expect(uploadRes.status).toBe(201);
    const { uploadId } = (await uploadRes.json()) as { uploadId: string };

    let completedAuditId = "";
    await waitForCondition(async () => {
      const runs = await client.db.select().from(auditRuns).where(eq(auditRuns.uploadId, uploadId));
      const done = runs.find((r) => r.status === "completed");
      if (done) { completedAuditId = done.id; return true; }
      return false;
    }, 30_000, `worker completes audit for upload ${uploadId}`);

    const resultsRes = await fetch(`${origin}/api/v1/audits/${completedAuditId}/results?page=1&limit=10`, { headers: { cookie } });
    expect(resultsRes.status).toBe(200);
    const resultsBody = (await resultsRes.json()) as { summary: { totalRows: number }; pagination: { totalFiltered: number }; items: unknown[] };
    expect(resultsBody.summary.totalRows).toBe(606);
    expect(resultsBody.pagination.totalFiltered).toBe(606);
    expect(resultsBody.items.length).toBe(10);

    const exportRes = await fetch(`${origin}/api/v1/audits/${completedAuditId}/exports`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, cookie },
      body: JSON.stringify({ format: "csv" }),
    });
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers.get("content-type")).toContain("text/csv");

    const delRes = await fetch(`${origin}/api/v1/account`, {
      method: "DELETE",
      headers: { "content-type": "application/json", origin, cookie },
      body: JSON.stringify({ password }),
    });
    expect(delRes.status).toBe(200);
  }, 180_000);
});
