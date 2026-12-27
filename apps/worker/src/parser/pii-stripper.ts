import type { ColumnMapping } from "./types.js";

const PII_HEADER_PATTERN = /\b(pembeli|penerima|telepon|telp|phone|hp|alamat|address|email|ktp|nik)\b/i;
const FEE_HEADER_PATTERN = /\b(biaya|potongan|komisi|fee|iklan|promosi|ongkir)\b/i;

export function isPiiHeader(header: string): boolean {
  return PII_HEADER_PATTERN.test(header);
}

export function isLikelyFeeHeader(header: string, groupHeader = ""): boolean {
  if (isPiiHeader(header)) return false;
  return FEE_HEADER_PATTERN.test(header) || /^biaya\b/i.test(groupHeader.trim());
}

export function findPiiColumnInMapping(mapping: ColumnMapping): string | null {
  for (const columnName of Object.values(mapping)) {
    if (columnName && isPiiHeader(columnName)) return columnName;
  }
  return null;
}
