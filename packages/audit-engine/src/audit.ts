import { checkAdministrasi, checkLayananProgram, checkProsesPesanan, checkTotal } from "./checks.js";
import type { AuditCheckResult, AuditOptions, AuditRule, OrderRow } from "./types.js";

function resolveReferenceDate(order: OrderRow, options?: AuditOptions): string {
  if (options?.acuanTanggal === "cair") {
    return order.tanggalDanaDilepaskan ?? "";
  }
  return order.tanggalPesanan;
}

export function auditOrder(order: OrderRow, rules: readonly AuditRule[], options?: AuditOptions): AuditCheckResult[] {
  const tanggal = resolveReferenceDate(order, options);
  const results: AuditCheckResult[] = [
    checkAdministrasi(order, rules, tanggal),
    checkProsesPesanan(order, rules, tanggal),
    checkTotal(order),
  ];

  const layananResult = checkLayananProgram(order, rules, tanggal);
  if (layananResult !== null) {
    results.push(layananResult);
  }

  return results;
}

export function auditOrders(orders: readonly OrderRow[], rules: readonly AuditRule[], options?: AuditOptions): AuditCheckResult[] {
  const results: AuditCheckResult[] = [];
  for (const order of orders) {
    results.push(...auditOrder(order, rules, options));
  }
  return results;
}
