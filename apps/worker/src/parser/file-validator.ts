import { MAX_FILE_SIZE_BYTES, type ParseReportFailure } from "./types.js";

export type SupportedExtension = ".xlsx" | ".csv";

const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04] as const;

export function detectFileExtension(fileName: string): SupportedExtension | null {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith(".xlsx")) return ".xlsx";
  if (lower.endsWith(".csv")) return ".csv";
  return null;
}

function hasZipMagicBytes(buffer: Uint8Array): boolean {
  if (buffer.byteLength < ZIP_MAGIC.length) return false;
  return ZIP_MAGIC.every((byte, idx) => buffer[idx] === byte);
}

function hasNullBytes(buffer: Uint8Array): boolean {
  const sampleLength = Math.min(buffer.byteLength, 8192);
  for (let i = 0; i < sampleLength; i += 1) {
    if (buffer[i] === 0x00) return true;
  }
  return false;
}

export function validateFileBeforeRead(fileName: string, buffer: Uint8Array): { ok: true; ext: SupportedExtension } | ParseReportFailure {
  if (buffer.byteLength > MAX_FILE_SIZE_BYTES) {
    return { ok: false, code: "FILE_TOO_LARGE", message: "Ukuran file melebihi batas maksimal 10 MB." };
  }

  const ext = detectFileExtension(fileName);
  if (!ext) {
    return { ok: false, code: "UNSUPPORTED_FILE_TYPE", message: "Format file tidak didukung. Gunakan file .xlsx atau .csv." };
  }

  if (buffer.byteLength === 0) {
    return { ok: false, code: "CORRUPTED_FILE", message: "File kosong atau rusak sehingga tidak dapat dibaca." };
  }

  if (ext === ".xlsx" && !hasZipMagicBytes(buffer)) {
    return { ok: false, code: "CORRUPTED_FILE", message: "File .xlsx rusak atau bukan arsip spreadsheet yang valid." };
  }

  if (ext === ".csv" && hasNullBytes(buffer)) {
    return { ok: false, code: "CORRUPTED_FILE", message: "File .csv rusak atau berisi data biner yang tidak valid." };
  }

  return { ok: true, ext };
}
