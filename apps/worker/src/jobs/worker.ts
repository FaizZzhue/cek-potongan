import PgBoss from "pg-boss";
import type { Pool } from "pg";
import type { Database } from "@cek-potongan/db";
import { createConsoleWorkerLogger } from "./logger.js";
import { executeParseUploadJob } from "./parse-upload-job.js";
import { executeRunAuditJob } from "./run-audit-job.js";
import { cleanupExpiredTempFiles } from "./temp-files.js";
import { QUEUE_CLEANUP_TEMP, QUEUE_PARSE_UPLOAD, QUEUE_RUN_AUDIT, type ParseUploadPayload, type RunAuditPayload, type WorkerJobDeps, type WorkerLogger } from "./types.js";

export interface StartWorkerConfig {
  readonly connectionString: string;
  readonly db: Database;
  readonly pool?: Pool;
  readonly tempDir: string;
  readonly logger?: WorkerLogger;
  readonly autoEnqueueAudit?: boolean;
  readonly retryLimit?: number;
  readonly retryDelaySeconds?: number;
  readonly pollingIntervalSeconds?: number;
  readonly hooks?: WorkerJobDeps["hooks"];
}

export interface RunningWorker {
  readonly boss: PgBoss;
  stop(): Promise<void>;
}

// In pg-boss v10, singletonKey requires queue policy 'singleton' (unique index on state = 'active')
// so at most one active job per key executes at a time.
export async function startWorker(config: StartWorkerConfig): Promise<RunningWorker> {
  const logger = config.logger ?? createConsoleWorkerLogger();
  const retryLimit = config.retryLimit ?? 3;
  const retryDelay = config.retryDelaySeconds ?? 1;
  const pollingIntervalSeconds = config.pollingIntervalSeconds ?? 1;
  const boss = new PgBoss({ connectionString: config.connectionString });
  await boss.start();

  const deps: WorkerJobDeps = {
    db: config.db,
    pool: config.pool,
    boss,
    tempDir: config.tempDir,
    logger,
    autoEnqueueAudit: config.autoEnqueueAudit ?? true,
    hooks: config.hooks,
  };

  await boss.createQueue(QUEUE_PARSE_UPLOAD, { name: QUEUE_PARSE_UPLOAD, policy: "singleton", retryLimit, retryDelay });
  await boss.createQueue(QUEUE_RUN_AUDIT, { name: QUEUE_RUN_AUDIT, policy: "singleton", retryLimit, retryDelay });
  await boss.createQueue(QUEUE_CLEANUP_TEMP, { name: QUEUE_CLEANUP_TEMP, policy: "singleton", retryLimit: 1 });
  await boss.schedule(QUEUE_CLEANUP_TEMP, "0 * * * *");

  await boss.work<ParseUploadPayload>(QUEUE_PARSE_UPLOAD, { includeMetadata: true, pollingIntervalSeconds }, async (jobs) => {
    for (const job of jobs) {
      await executeParseUploadJob(deps, job.data, { retryCount: job.retryCount, retryLimit: job.retryLimit });
    }
  });

  await boss.work<RunAuditPayload>(QUEUE_RUN_AUDIT, { includeMetadata: true, pollingIntervalSeconds }, async (jobs) => {
    for (const job of jobs) {
      await executeRunAuditJob(deps, job.data, { retryCount: job.retryCount, retryLimit: job.retryLimit });
    }
  });

  await boss.work(QUEUE_CLEANUP_TEMP, { pollingIntervalSeconds }, async () => {
    const res = await cleanupExpiredTempFiles(config.db, config.tempDir);
    logger.log({ level: "info", event: "cleanup_temp_files.completed", deletedFiles: res.deletedFiles, failedUploads: res.failedUploads });
  });

  return {
    boss,
    async stop() {
      await boss.stop({ graceful: true, timeout: 5000 });
    },
  };
}

export async function enqueueParseUpload(boss: PgBoss, payload: ParseUploadPayload): Promise<string | null> {
  return boss.send(QUEUE_PARSE_UPLOAD, payload, { singletonKey: payload.uploadId });
}

export async function enqueueRunAudit(boss: PgBoss, payload: RunAuditPayload): Promise<string | null> {
  return boss.send(QUEUE_RUN_AUDIT, payload, { singletonKey: payload.auditRunId });
}
