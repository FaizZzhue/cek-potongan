import { findPiiColumnInMapping, isPiiHeader } from "./pii-stripper.js";
import type { ColumnMapping, MappedField, ParseReportFailure, RequiredField } from "./types.js";
import { cellToTrimmedString } from "./value-parser.js";

export const REQUIRED_FIELDS: readonly RequiredField[] = [
  "noPesanan",
  "sku",
  "tanggalPesanan",
  "hargaProduk",
  "biayaAdministrasi",
  "biayaProsesPesanan",
  "totalPenghasilan",
];

const FIELD_ALIASES: Readonly<Record<string, MappedField>> = {
  "no. pesanan": "noPesanan",
  "no pesanan": "noPesanan",
  "nomor pesanan": "noPesanan",
  "order id": "noPesanan",
  "lihat berdasarkan": "lihatBerdasarkan",
  "tipe baris": "lihatBerdasarkan",
  "kode sku (asumsi)": "sku",
  "kode sku": "sku",
  "nomor referensi sku": "sku",
  sku: "sku",
  "jumlah (asumsi)": "jumlah",
  jumlah: "jumlah",
  qty: "jumlah",
  "waktu pesanan dibuat": "tanggalPesanan",
  "tanggal pesanan": "tanggalPesanan",
  "tgl pesanan": "tanggalPesanan",
  "tanggal dana dilepaskan": "tanggalDanaDilepaskan",
  "tanggal cair": "tanggalDanaDilepaskan",
  "harga produk": "hargaProduk",
  "jumlah pengembalian dana ke pembeli": "pengembalianDana",
  "pengembalian dana": "pengembalianDana",
  "biaya administrasi (termasuk ppn 11%)": "biayaAdministrasi",
  "biaya administrasi": "biayaAdministrasi",
  "biaya admin": "biayaAdministrasi",
  "biaya proses pesanan": "biayaProsesPesanan",
  "biaya pemrosesan pesanan": "biayaProsesPesanan",
  "biaya program (sintetis)": "biayaProgram",
  "biaya program": "biayaProgram",
  "biaya layanan program": "biayaProgram",
  "total penghasilan": "totalPenghasilan",
  "total diterima": "totalPenghasilan",
};

const MAX_HEADER_SCAN_ROWS = 20;

export function normalizeHeaderName(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

export interface DetectedHeaderRow {
  readonly headerRowIndex: number;
  readonly headers: string[];
  readonly groupHeaders: string[];
}

function scoreHeaderCandidate(cells: readonly string[], manualTargets: ReadonlySet<string>): number {
  let score = 0;
  for (const cell of cells) {
    const normalized = normalizeHeaderName(cell);
    if (normalized === "") continue;
    if (FIELD_ALIASES[normalized] !== undefined) score += 1;
    if (manualTargets.has(normalized)) score += 2;
  }
  return score;
}

export function findHeaderRow(rows: readonly (readonly unknown[])[], manualMapping?: ColumnMapping): DetectedHeaderRow | null {
  const manualTargets = new Set<string>();
  if (manualMapping) {
    for (const columnName of Object.values(manualMapping)) {
      if (columnName) manualTargets.add(normalizeHeaderName(columnName));
    }
  }

  const limit = Math.min(rows.length, MAX_HEADER_SCAN_ROWS);
  let bestIndex = -1;
  let bestScore = 0;
  let bestHeaders: string[] = [];

  for (let i = 0; i < limit; i += 1) {
    const row = rows[i];
    if (!row) continue;
    const headers = row.map(cellToTrimmedString);
    const score = scoreHeaderCandidate(headers, manualTargets);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
      bestHeaders = headers;
    }
  }

  if (bestIndex < 0 || bestScore < 2) return null;

  const groupRow = bestIndex > 0 ? rows[bestIndex - 1] : undefined;
  const groupHeaders = groupRow ? groupRow.map(cellToTrimmedString) : [];
  return { headerRowIndex: bestIndex, headers: bestHeaders, groupHeaders };
}

export type ResolvedMappingResult =
  | { readonly ok: true; readonly mapping: ColumnMapping; readonly headerToIndex: Map<string, number> }
  | ParseReportFailure;

export function resolveColumnMapping(headers: readonly string[], manualMapping?: ColumnMapping): ResolvedMappingResult {
  if (manualMapping) {
    const piiColumn = findPiiColumnInMapping(manualMapping);
    if (piiColumn) {
      return { ok: false, code: "PII_COLUMN_NOT_ALLOWED", message: `Kolom data pribadi pembeli ("${piiColumn}") tidak boleh dipetakan.` };
    }
  }

  const normalizedToHeader = new Map<string, string>();
  const headerToIndex = new Map<string, number>();
  const suggestedMapping: ColumnMapping = {};

  for (let i = 0; i < headers.length; i += 1) {
    const header = headers[i];
    if (!header) continue;
    headerToIndex.set(header, i);
    const normalized = normalizeHeaderName(header);
    normalizedToHeader.set(normalized, header);
    const field = FIELD_ALIASES[normalized];
    if (field && !suggestedMapping[field]) {
      suggestedMapping[field] = header;
    }
  }

  const appliedMapping: ColumnMapping = { ...suggestedMapping };
  if (manualMapping) {
    for (const [field, columnName] of Object.entries(manualMapping) as Array<[MappedField, string | undefined]>) {
      if (!columnName) continue;
      const matched = normalizedToHeader.get(normalizeHeaderName(columnName));
      if (!matched) {
        return { ok: false, code: "INVALID_MAPPING", message: `Kolom "${columnName}" pada pemetaan manual tidak ditemukan di baris header.` };
      }
      appliedMapping[field] = matched;
    }
  }

  const missingFields = REQUIRED_FIELDS.filter((field) => !appliedMapping[field]);
  if (missingFields.length > 0) {
    const safeHeaders = headers.filter((h) => h !== "" && !isPiiHeader(h));
    return {
      ok: false,
      code: "MAPPING_REQUIRED",
      message: `Pemetaan kolom wajib belum lengkap: ${missingFields.join(", ")}.`,
      missingFields,
      detectedHeaders: safeHeaders,
      suggestedMapping: appliedMapping,
    };
  }

  return { ok: true, mapping: appliedMapping, headerToIndex };
}
