import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createDb, loadRootEnvIfPresent, resolveSharedTempDir } from "@cek-potongan/db";
import { createConsoleWorkerLogger } from "./jobs/logger.js";
import { cleanupExpiredTempFiles } from "./jobs/temp-files.js";
import { startWorker } from "./jobs/worker.js";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(CURRENT_DIR, "../../..");

export interface WorkerCliConfig {
  readonly databaseUrl: string;
  readonly tempDir: string;
  readonly pollingIntervalSeconds: number;
}

export function resolveWorkerCliConfig(env: Readonly<Record<string, string | undefined>>, repoRoot: string = REPO_ROOT): WorkerCliConfig {
  const databaseUrl = env["DATABASE_URL"]?.trim() ?? "";
  if (!databaseUrl) {
    throw new Error("Konfigurasi kurang: DATABASE_URL wajib diatur.");
  }

  const rawTempDir = env["TEMP_UPLOAD_DIR"]?.trim() ?? "";
  if (!rawTempDir) {
    throw new Error("Konfigurasi kurang: TEMP_UPLOAD_DIR wajib diatur agar sama dengan apps/web.");
  }

  const rawPoll = env["WORKER_POLL_INTERVAL_SECONDS"]?.trim();
  const pollingIntervalSeconds = rawPoll ? Number(rawPoll) : 1;
  if (!Number.isFinite(pollingIntervalSeconds) || pollingIntervalSeconds < 0.5) {
    throw new Error("Konfigurasi tidak valid: WORKER_POLL_INTERVAL_SECONDS harus angka >= 0.5.");
  }

  return { databaseUrl, tempDir: resolveSharedTempDir(rawTempDir, repoRoot), pollingIntervalSeconds };
}

export async function runWorkerCli(env: Readonly<Record<string, string | undefined>> = process.env): Promise<void> {
  const config = resolveWorkerCliConfig(env);
  const logger = createConsoleWorkerLogger();
  await fs.mkdir(config.tempDir, { recursive: true });

  const dbClient = createDb(config.databaseUrl);
  const worker = await startWorker({
    connectionString: config.databaseUrl,
    db: dbClient.db,
    pool: dbClient.pool,
    tempDir: config.tempDir,
    pollingIntervalSeconds: config.pollingIntervalSeconds,
    logger,
  });

  const initialCleanup = await cleanupExpiredTempFiles(dbClient.db, config.tempDir);
  logger.log({ level: "info", event: "worker.started", deletedFiles: initialCleanup.deletedFiles, failedUploads: initialCleanup.failedUploads });

  let stopping = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (stopping) return;
    stopping = true;
    logger.log({ level: "info", event: "worker.stopping", status: signal });
    try {
      await worker.stop();
      await dbClient.close();
      logger.log({ level: "info", event: "worker.stopped" });
      process.exit(0);
    } catch {
      logger.log({ level: "error", event: "worker.stop_failed", errorCode: "WORKER_STOP_FAILED" });
      process.exit(1);
    }
  };

  process.on("SIGINT", () => { void shutdown("SIGINT"); });
  process.on("SIGTERM", () => { void shutdown("SIGTERM"); });
}

const isCliEntry = process.argv[1]?.endsWith("cli.ts") || process.argv[1]?.endsWith("cli.js");
if (isCliEntry) {
  loadRootEnvIfPresent(REPO_ROOT);
  runWorkerCli(process.env).catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : "Worker gagal dijalankan.");
    process.exit(1);
  });
}
