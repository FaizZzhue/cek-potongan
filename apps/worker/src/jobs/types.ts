import type PgBoss from "pg-boss";
import type { Pool } from "pg";
import type { Database } from "@cek-potongan/db";
import type { ColumnMapping } from "../parser/types.js";

export const QUEUE_PARSE_UPLOAD = "parse-upload";
export const QUEUE_RUN_AUDIT = "run-audit";
export const QUEUE_CLEANUP_TEMP = "cleanup-temp-files";

export interface ParseUploadPayload {
  readonly uploadId: string;
  readonly filePath: string;
  readonly fileName: string;
  readonly manualMapping?: ColumnMapping;
}

export interface RunAuditPayload {
  readonly auditRunId: string;
}

export interface JobAttemptInfo {
  readonly retryCount: number;
  readonly retryLimit: number;
}

export interface SafeLogEntry {
  readonly level: "info" | "warn" | "error";
  readonly event: string;
  readonly uploadId?: string;
  readonly auditRunId?: string;
  readonly status?: string;
  readonly errorCode?: string;
  readonly attempt?: number;
  readonly maxAttempts?: number;
  readonly orderCount?: number;
  readonly resultCount?: number;
  readonly deletedFiles?: number;
  readonly failedUploads?: number;
  readonly durationMs?: number;
}

export interface WorkerLogger {
  log(entry: SafeLogEntry): void;
}

export interface WorkerJobDeps {
  readonly db: Database;
  readonly pool?: Pool;
  readonly boss?: PgBoss;
  readonly tempDir: string;
  readonly logger: WorkerLogger;
  readonly autoEnqueueAudit?: boolean;
  readonly hooks?: {
    readonly beforeParseCommit?: () => Promise<void>;
    readonly beforeAuditCommit?: () => Promise<void>;
  };
}

export interface ParseUploadOutcome {
  readonly outcome: "parsed" | "needs_mapping" | "failed" | "skipped";
  readonly status: string;
  readonly orderCount?: number;
  readonly auditId?: string;
  readonly errorCode?: string;
}

export interface RunAuditOutcome {
  readonly outcome: "completed" | "failed" | "skipped";
  readonly status: string;
  readonly resultCount?: number;
}
