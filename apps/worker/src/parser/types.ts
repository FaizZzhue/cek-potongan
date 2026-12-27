import type { OrderRow } from "@cek-potongan/audit-engine";

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const DEFAULT_MAX_ROWS = 50_000;

export type RequiredField =
  | "noPesanan"
  | "sku"
  | "tanggalPesanan"
  | "hargaProduk"
  | "biayaAdministrasi"
  | "biayaProsesPesanan"
  | "totalPenghasilan";

export type OptionalField =
  | "lihatBerdasarkan"
  | "jumlah"
  | "tanggalDanaDilepaskan"
  | "pengembalianDana"
  | "biayaProgram";

export type MappedField = RequiredField | OptionalField;
export type ColumnMapping = Partial<Record<MappedField, string>>;

export type ParserErrorCode =
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_FILE_TYPE"
  | "CORRUPTED_FILE"
  | "ROW_LIMIT_EXCEEDED"
  | "HEADER_NOT_FOUND"
  | "MAPPING_REQUIRED"
  | "INVALID_MAPPING"
  | "PII_COLUMN_NOT_ALLOWED"
  | "INVALID_FEE_VALUE"
  | "AMBIGUOUS_NUMBER"
  | "INVALID_DATE";

export interface UnknownFeeFinding {
  readonly noPesanan: string;
  readonly kolom: string;
  readonly status: "tidak_dapat_dipastikan";
  readonly alasan: "kolom_biaya_tidak_dikenal";
  readonly aktual: number | null;
  readonly seharusnya: null;
  readonly selisih: null;
  readonly versiAturan: null;
}

export interface ParseReportInput {
  readonly fileName: string;
  readonly buffer: Uint8Array;
  readonly manualMapping?: ColumnMapping;
  readonly maxRows?: number;
}

export interface ParseReportSuccess {
  readonly ok: true;
  readonly orders: OrderRow[];
  readonly unknownFeeFindings: UnknownFeeFinding[];
  readonly unknownFeeColumns: string[];
  readonly duplicateOrderNumbers: string[];
  readonly skippedNonOrderRows: number;
  readonly processedSheets: string[];
  readonly headerRowIndex: number;
  readonly appliedMapping: ColumnMapping;
  readonly droppedColumns: string[];
}

export interface ParseReportFailure {
  readonly ok: false;
  readonly code: ParserErrorCode;
  readonly message: string;
  readonly missingFields?: RequiredField[];
  readonly detectedHeaders?: string[];
  readonly suggestedMapping?: ColumnMapping;
}

export type ParseReportResult = ParseReportSuccess | ParseReportFailure;

export interface RawSheetData {
  readonly name: string;
  readonly rows: readonly (readonly unknown[])[];
}
