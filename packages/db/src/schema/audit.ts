import { sql } from "drizzle-orm";
import { bigint, boolean, check, date, index, integer, jsonb, numeric, pgTable, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { shops } from "./auth.js";

export interface AuditRunConfigSnapshot {
  readonly platform: string;
  readonly category: string;
  readonly discountSkus: readonly { readonly sku: string; readonly activeFrom: string }[];
}

export const uploads = pgTable(
  "uploads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    fileName: text("file_name"),
    fileHash: text("file_hash").notNull(),
    jobId: text("job_id"),
    status: text("status").notNull(),
    unknownFeeColumns: text("unknown_fee_columns").array().notNull().default(sql`'{}'::text[]`),
    duplicateOrderNumbers: text("duplicate_order_numbers").array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uploads_shop_file_hash_active_uidx").on(table.shopId, table.fileHash).where(sql`${table.status} <> 'failed'`),
    index("uploads_shop_id_idx").on(table.shopId),
    check("uploads_status_check", sql`${table.status} IN ('uploaded', 'needs_mapping', 'parsed', 'failed')`),
  ],
);

// sku and quantity stay nullable without default values because their presence in real reports is still an assumption.
export const orderLines = pgTable(
  "order_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    uploadId: uuid("upload_id").notNull().references(() => uploads.id, { onDelete: "cascade" }),
    orderNo: text("order_no").notNull(),
    sku: text("sku"),
    quantity: integer("quantity"),
    orderDate: date("order_date").notNull(),
    releaseDate: date("release_date"),
    productPrice: bigint("product_price", { mode: "number" }).notNull(),
    refundAmount: bigint("refund_amount", { mode: "number" }).notNull().default(0),
    totalIncome: bigint("total_income", { mode: "number" }).notNull(),
    isDuplicate: boolean("is_duplicate").notNull().default(false),
  },
  (table) => [index("order_lines_upload_order_idx").on(table.uploadId, table.orderNo)],
);

export const feeLines = pgTable(
  "fee_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderLineId: uuid("order_line_id").notNull().references(() => orderLines.id, { onDelete: "cascade" }),
    feeType: text("fee_type").notNull(),
    amount: bigint("amount", { mode: "number" }),
    isUnknownColumn: boolean("is_unknown_column").notNull().default(false),
  },
  (table) => [
    index("fee_lines_order_line_id_idx").on(table.orderLineId),
    check("fee_lines_amount_or_unknown_check", sql`${table.amount} IS NOT NULL OR ${table.isUnknownColumn}`),
  ],
);

/**
 * Published rules (published_at IS NOT NULL) are immutable and locked against UPDATE/DELETE by a PostgreSQL trigger.
 * An older published version stops applying without mutating its row: rule lookup selects the latest published version
 * whose valid_from <= transaction date, so publishing a newer version with a later valid_from supersedes it automatically.
 */
export const feeRules = pgTable(
  "fee_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    platform: text("platform").notNull(),
    feeType: text("fee_type").notNull(),
    category: text("category").notNull(),
    rate: numeric("rate", { precision: 7, scale: 4 }),
    fixedAmount: bigint("fixed_amount", { mode: "number" }),
    validFrom: date("valid_from").notNull(),
    validTo: date("valid_to"),
    version: integer("version").notNull(),
    sourceUrl: text("source_url").notNull(),
    isIllustrative: boolean("is_illustrative").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("fee_rules_platform_fee_cat_ver_uq").on(table.platform, table.feeType, table.category, table.version),
    index("fee_rules_lookup_idx").on(table.platform, table.feeType, table.category, table.validFrom),
  ],
);

// configSnapshot freezes shop discount SKU configuration at audit time so historical audits remain reproducible.
export const auditRuns = pgTable(
  "audit_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    uploadId: uuid("upload_id").notNull().references(() => uploads.id, { onDelete: "cascade" }),
    jobId: text("job_id"),
    configSnapshot: jsonb("config_snapshot").$type<AuditRunConfigSnapshot>().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: text("status").notNull(),
  },
  (table) => [
    uniqueIndex("audit_runs_active_per_upload_uidx").on(table.uploadId).where(sql`${table.status} IN ('queued', 'running')`),
    index("audit_runs_upload_id_idx").on(table.uploadId),
    check("audit_runs_status_check", sql`${table.status} IN ('queued', 'running', 'completed', 'failed')`),
  ],
);

export const auditResults = pgTable(
  "audit_results",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    runId: uuid("run_id").notNull().references(() => auditRuns.id, { onDelete: "cascade" }),
    orderLineId: uuid("order_line_id").notNull().references(() => orderLines.id, { onDelete: "cascade" }),
    checkType: text("check_type").notNull(),
    feeLineId: uuid("fee_line_id").references(() => feeLines.id, { onDelete: "cascade" }),
    ruleId: uuid("rule_id").references(() => feeRules.id, { onDelete: "restrict" }),
    actual: bigint("actual", { mode: "number" }),
    expected: bigint("expected", { mode: "number" }),
    diff: bigint("diff", { mode: "number" }),
    status: text("status").notNull(),
    reason: text("reason").notNull().default(""),
  },
  (table) => [
    unique("audit_results_run_order_check_uq").on(table.runId, table.orderLineId, table.checkType),
    index("audit_results_run_status_idx").on(table.runId, table.status),
    index("audit_results_order_line_id_idx").on(table.orderLineId),
    index("audit_results_fee_line_id_idx").on(table.feeLineId),
    index("audit_results_rule_id_idx").on(table.ruleId),
    check("audit_results_status_check", sql`${table.status} IN ('sesuai', 'selisih', 'tidak_dapat_dipastikan')`),
    check("audit_results_check_type_nonempty_check", sql`length(trim(${table.checkType})) > 0`),
  ],
);
