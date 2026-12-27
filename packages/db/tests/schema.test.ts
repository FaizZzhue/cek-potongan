import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "../src/schema/index.js";

const ALL_TABLES = [
  schema.users,
  schema.sessions,
  schema.accounts,
  schema.verifications,
  schema.authRateLimits,
  schema.shops,
  schema.discountSkus,
  schema.columnMappings,
  schema.auditLogs,
  schema.uploads,
  schema.orderLines,
  schema.feeLines,
  schema.feeRules,
  schema.auditRuns,
  schema.auditResults,
] as const;

const PII_COLUMN_PATTERN = /(pembeli|buyer|penerima|phone|telepon|address|alamat|username|ktp|nik)/i;

describe("packages/db schema metadata", () => {
  it("contains the 15 MVP + auth tables and omits deferred billing/notification tables", () => {
    const names = ALL_TABLES.map((t) => getTableConfig(t).name);
    expect(names).toHaveLength(15);
    expect("plans" in schema).toBe(false);
    expect("subscriptions" in schema).toBe(false);
    expect("invoices" in schema).toBe(false);
    expect("payments" in schema).toBe(false);
    expect("notifications" in schema).toBe(false);
  });

  it("contains zero buyer PII columns across all tables", () => {
    for (const table of ALL_TABLES) {
      const cfg = getTableConfig(table);
      for (const col of cfg.columns) {
        // sessions.ip_address is a server audit/session field, not buyer PII.
        if (cfg.name === "sessions" && col.name === "ip_address") continue;
        expect(PII_COLUMN_PATTERN.test(col.name), `Unexpected PII column ${cfg.name}.${col.name}`).toBe(false);
      }
    }
  });

  it("enforces audit_results columns, unique constraint, and checks", () => {
    const cfg = getTableConfig(schema.auditResults);
    const colMap = new Map(cfg.columns.map((c) => [c.name, c]));

    expect(colMap.get("order_line_id")?.notNull).toBe(true);
    expect(colMap.get("check_type")?.notNull).toBe(true);
    expect(colMap.get("fee_line_id")?.notNull).toBe(false);
    expect(colMap.get("rule_id")?.notNull).toBe(false);

    const uniqueCols = cfg.uniqueConstraints.map((u) => u.columns.map((c) => c.name));
    expect(uniqueCols).toContainEqual(["run_id", "order_line_id", "check_type"]);

    const checkNames = cfg.checks.map((c) => c.name);
    expect(checkNames).toContain("audit_results_status_check");
    expect(checkNames).toContain("audit_results_check_type_nonempty_check");
  });

  it("keeps order_lines.sku and quantity nullable without defaults, and stores Rupiah amounts as bigint", () => {
    const orderCfg = getTableConfig(schema.orderLines);
    const orderCols = new Map(orderCfg.columns.map((c) => [c.name, c]));
    expect(orderCols.get("sku")?.notNull).toBe(false);
    expect(orderCols.get("sku")?.hasDefault).toBe(false);
    expect(orderCols.get("quantity")?.notNull).toBe(false);
    expect(orderCols.get("quantity")?.hasDefault).toBe(false);

    const moneyColumns = [
      [schema.orderLines, ["product_price", "refund_amount", "total_income"]],
      [schema.feeLines, ["amount"]],
      [schema.feeRules, ["fixed_amount"]],
      [schema.auditResults, ["actual", "expected", "diff"]],
    ] as const;

    for (const [table, colNames] of moneyColumns) {
      const cfg = getTableConfig(table);
      const colMap = new Map(cfg.columns.map((c) => [c.name, c]));
      for (const name of colNames) {
        expect(colMap.get(name)?.columnType).toBe("PgBigInt53");
      }
    }
  });

  it("enforces case-insensitive email unique index, column_mappings uniqueness, fee_rules version uniqueness, and FK indexes", () => {
    const usersCfg = getTableConfig(schema.users);
    expect(usersCfg.indexes.map((i) => i.config.name)).toContain("users_email_lower_uidx");
    expect(usersCfg.checks.map((c) => c.name)).toContain("users_role_check");

    const mappingCfg = getTableConfig(schema.columnMappings);
    expect(mappingCfg.uniqueConstraints.map((u) => u.columns.map((c) => c.name))).toContainEqual(["shop_id", "format"]);

    const feeRulesCfg = getTableConfig(schema.feeRules);
    expect(feeRulesCfg.columns.map((c) => c.name)).toContain("published_at");
    expect(feeRulesCfg.uniqueConstraints.map((u) => u.columns.map((c) => c.name))).toContainEqual([
      "platform",
      "fee_type",
      "category",
      "version",
    ]);

    const feeLinesCfg = getTableConfig(schema.feeLines);
    expect(feeLinesCfg.checks.map((c) => c.name)).toContain("fee_lines_amount_or_unknown_check");

    const auditRunsCfg = getTableConfig(schema.auditRuns);
    expect(auditRunsCfg.columns.find((c) => c.name === "config_snapshot")?.notNull).toBe(true);

    for (const table of ALL_TABLES) {
      const cfg = getTableConfig(table);
      const indexedFirstCols = new Set<string>();
      for (const idx of cfg.indexes) {
        const first = idx.config.columns[0];
        if (first && "name" in first && typeof first.name === "string") indexedFirstCols.add(first.name);
      }
      for (const fk of cfg.foreignKeys) {
        for (const col of fk.reference().columns) {
          expect(indexedFirstCols.has(col.name), `Missing index on FK ${cfg.name}.${col.name}`).toBe(true);
        }
      }
    }
  });
});
