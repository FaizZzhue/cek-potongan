import { isValidIsoDate } from "./calculator.js";
import type { AuditRule } from "./types.js";

function isRuleEffectiveOnDate(rule: AuditRule, tanggal: string): boolean {
  if (!isValidIsoDate(rule.berlakuMulai) || tanggal < rule.berlakuMulai) return false;
  if (rule.berlakuSampai && isValidIsoDate(rule.berlakuSampai)) {
    return tanggal <= rule.berlakuSampai;
  }
  return true;
}

export function selectActiveRule(rules: readonly AuditRule[], jenis: string, kunci: string, tanggal: string): AuditRule | null {
  if (!isValidIsoDate(tanggal)) return null;

  let selected: AuditRule | null = null;
  for (const rule of rules) {
    if (rule.jenis !== jenis || rule.kunci !== kunci || !isRuleEffectiveOnDate(rule, tanggal)) continue;
    if (!selected || rule.berlakuMulai > selected.berlakuMulai) {
      selected = rule;
    }
  }
  return selected;
}

export function isSkuEligibleForDiscount(rules: readonly AuditRule[], sku: string, tanggal: string): boolean {
  if (sku.trim() === "") return false;
  const rule = selectActiveRule(rules, "sku_terdaftar_diskon", sku, tanggal);
  return rule !== null && rule.nilai.trim().toLowerCase() === "ya";
}

export function formatRuleVersion(rule: AuditRule): string {
  return rule.versi ?? `${rule.jenis}:${rule.kunci}@${rule.berlakuMulai}`;
}
