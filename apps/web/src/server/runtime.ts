import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PgBoss from "pg-boss";
import { createDb, loadRootEnvIfPresent, resolveSharedTempDir, type DatabaseClient } from "@cek-potongan/db";
import { createAppAuth, type AppAuth } from "./auth/auth-instance.js";
import type { AuthServiceContext } from "./auth/service.js";
import { getAppOrigin, validateProductionStartupConfig } from "./config.js";
import { createEmailSender, type EmailSender } from "./email/sender.js";
import type { Stage2Context } from "./stage2/service.js";

export interface WebRuntime {
  readonly dbClient: DatabaseClient;
  readonly emailSender: EmailSender;
  readonly auth: AppAuth;
  readonly boss?: PgBoss;
  readonly tempDir: string;
  readonly serviceContext: AuthServiceContext;
  readonly stage2Context?: Stage2Context;
}

let cachedRuntime: WebRuntime | null = null;
let cachedBossPromise: Promise<PgBoss> | null = null;

export function setWebRuntimeForTests(runtime: WebRuntime | null): void {
  cachedRuntime = runtime;
  cachedBossPromise = null;
}

const RUNTIME_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(RUNTIME_DIR, "../../../..");

export function getWebRuntime(): WebRuntime {
  if (cachedRuntime) return cachedRuntime;

  if (!process.env["VITEST"]) {
    loadRootEnvIfPresent(REPO_ROOT);
  }
  validateProductionStartupConfig(process.env);
  const databaseUrl = process.env["DATABASE_URL"];
  if (!databaseUrl) throw new Error("DATABASE_URL wajib diatur.");

  const isProduction = process.env["NODE_ENV"] === "production";
  const secret = process.env["BETTER_AUTH_SECRET"] ?? "dev-only-secret-change-me-in-production-32chars";
  const rawTempDir = process.env["TEMP_UPLOAD_DIR"]?.trim();
  const tempDir = rawTempDir ? resolveSharedTempDir(rawTempDir, REPO_ROOT) : path.join(os.tmpdir(), "cek-potongan-uploads");
  const dbClient = createDb(databaseUrl);
  const emailSender = createEmailSender(process.env);
  const auth = createAppAuth({ db: dbClient.db, emailSender, baseURL: getAppOrigin(process.env), secret, isProduction });

  cachedRuntime = { dbClient, emailSender, auth, tempDir, serviceContext: { db: dbClient.db, auth } };
  return cachedRuntime;
}

export async function getStage2Context(): Promise<Stage2Context> {
  const runtime = getWebRuntime();
  if (runtime.stage2Context) return runtime.stage2Context;

  if (!cachedBossPromise) {
    const databaseUrl = process.env["DATABASE_URL"];
    if (!databaseUrl) throw new Error("DATABASE_URL wajib diatur.");
    const boss = new PgBoss({ connectionString: databaseUrl });
    cachedBossPromise = boss.start().then(() => boss);
  }
  const boss = await cachedBossPromise;
  return { db: runtime.dbClient.db, pool: runtime.dbClient.pool, boss, auth: runtime.auth, tempDir: runtime.tempDir };
}
