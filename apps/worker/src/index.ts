export { detectCsvDelimiter, parseCsvLine, readCsvBuffer } from "./parser/csv-reader.js";
export { detectFileExtension, validateFileBeforeRead } from "./parser/file-validator.js";
export { findHeaderRow, normalizeHeaderName, REQUIRED_FIELDS, resolveColumnMapping } from "./parser/header-detector.js";
export { parseReport } from "./parser/parse-report.js";
export { findPiiColumnInMapping, isLikelyFeeHeader, isPiiHeader } from "./parser/pii-stripper.js";
export { DEFAULT_MAX_ROWS, MAX_FILE_SIZE_BYTES } from "./parser/types.js";
export type { ColumnMapping, MappedField, OptionalField, ParseReportFailure, ParseReportInput, ParseReportResult, ParseReportSuccess, ParserErrorCode, RequiredField, UnknownFeeFinding } from "./parser/types.js";
export { cellToTrimmedString, parseDateCell, parseRupiahCell } from "./parser/value-parser.js";

export { createAndEnqueueAuditRun, createAndEnqueueAuditRunInTx, createPgBossTxAdapter, runWithPgClientTransaction, sendParseUploadInTx, type CreateAuditRunResult, type PgBossTxDb } from "./jobs/audit-enqueue.js";
export { createConsoleWorkerLogger } from "./jobs/logger.js";
export { executeParseUploadJob } from "./jobs/parse-upload-job.js";
export { buildAuditRulesFromDb, loadPublishedRulesForShop, sortPublishedRulesDeterministically } from "./jobs/rule-loader.js";
export { executeRunAuditJob } from "./jobs/run-audit-job.js";
export { cleanupExpiredTempFiles, removeTempFileSafely, resolveSafeTempFilePath, TEMP_FILE_MAX_AGE_MS } from "./jobs/temp-files.js";
export { QUEUE_CLEANUP_TEMP, QUEUE_PARSE_UPLOAD, QUEUE_RUN_AUDIT } from "./jobs/types.js";
export type { JobAttemptInfo, ParseUploadOutcome, ParseUploadPayload, RunAuditOutcome, RunAuditPayload, SafeLogEntry, WorkerJobDeps, WorkerLogger } from "./jobs/types.js";
export { enqueueParseUpload, enqueueRunAudit, startWorker, type RunningWorker, type StartWorkerConfig } from "./jobs/worker.js";
