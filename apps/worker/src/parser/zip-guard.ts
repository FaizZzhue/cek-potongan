import { createInflateRaw } from "node:zlib";
import type { ParseReportFailure } from "./types.js";

export const MAX_XLSX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024;
export const MAX_ZIP_ENTRIES = 500;

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;

export interface ZipGuardLimits {
  readonly maxUncompressedBytes?: number;
  readonly maxEntries?: number;
}

function findEocdOffset(buf: Buffer): number {
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (buf.readUInt32LE(i) === EOCD_SIG) return i;
  }
  return -1;
}

function inflateBounded(compressed: Buffer, remainingBytes: number): Promise<{ ok: true; bytes: number } | { ok: false; code: "FILE_TOO_LARGE" | "CORRUPTED_FILE" }> {
  return new Promise((resolve) => {
    const inflater = createInflateRaw();
    let total = 0;
    let settled = false;

    const finish = (res: { ok: true; bytes: number } | { ok: false; code: "FILE_TOO_LARGE" | "CORRUPTED_FILE" }) => {
      if (settled) return;
      settled = true;
      inflater.destroy();
      resolve(res);
    };

    inflater.on("data", (chunk: Buffer) => {
      total += chunk.byteLength;
      if (total > remainingBytes) finish({ ok: false, code: "FILE_TOO_LARGE" });
    });
    inflater.on("error", () => finish({ ok: false, code: "CORRUPTED_FILE" }));
    inflater.on("end", () => finish({ ok: true, bytes: total }));
    inflater.end(compressed);
  });
}

// Counts ACTUAL decompressed bytes via streaming inflate instead of trusting ZIP header sizes, which can be spoofed.
export async function verifyXlsxDecompressionBounds(
  input: Uint8Array,
  limits: ZipGuardLimits = {},
): Promise<{ ok: true; actualUncompressedBytes: number; entries: number } | ParseReportFailure> {
  const maxUncompressedBytes = limits.maxUncompressedBytes ?? MAX_XLSX_UNCOMPRESSED_BYTES;
  const maxEntries = limits.maxEntries ?? MAX_ZIP_ENTRIES;
  const buf = Buffer.from(input.buffer, input.byteOffset, input.byteLength);

  const eocdOffset = findEocdOffset(buf);
  if (eocdOffset < 0) return { ok: false, code: "CORRUPTED_FILE", message: "Struktur arsip .xlsx rusak atau tidak valid." };

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  if (totalEntries > maxEntries) {
    return { ok: false, code: "FILE_TOO_LARGE", message: "Jumlah entri arsip .xlsx melebihi batas aman." };
  }

  let cursor = cdOffset;
  let actualTotal = 0;
  let entryCount = 0;

  while (entryCount < totalEntries) {
    if (cursor + 46 > buf.length || buf.readUInt32LE(cursor) !== CD_SIG) {
      return { ok: false, code: "CORRUPTED_FILE", message: "Header direktori arsip .xlsx tidak valid." };
    }
    const method = buf.readUInt16LE(cursor + 10);
    const compressedSize = buf.readUInt32LE(cursor + 20);
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    const lfhOffset = buf.readUInt32LE(cursor + 42);
    cursor += 46 + nameLen + extraLen + commentLen;
    entryCount += 1;

    if (lfhOffset + 30 > buf.length || buf.readUInt32LE(lfhOffset) !== LFH_SIG) {
      return { ok: false, code: "CORRUPTED_FILE", message: "Header entri arsip .xlsx tidak valid." };
    }
    const lfhNameLen = buf.readUInt16LE(lfhOffset + 26);
    const lfhExtraLen = buf.readUInt16LE(lfhOffset + 28);
    const dataStart = lfhOffset + 30 + lfhNameLen + lfhExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buf.length) {
      return { ok: false, code: "CORRUPTED_FILE", message: "Ukuran data terkompresi .xlsx tidak konsisten." };
    }

    const slice = buf.subarray(dataStart, dataEnd);
    const remaining = maxUncompressedBytes - actualTotal;
    if (method === 0) {
      if (slice.byteLength > remaining) {
        return { ok: false, code: "FILE_TOO_LARGE", message: "Ukuran hasil dekompresi file .xlsx melebihi batas aman." };
      }
      actualTotal += slice.byteLength;
    } else if (method === 8) {
      const inflated = await inflateBounded(slice, remaining);
      if (!inflated.ok) {
        return inflated.code === "FILE_TOO_LARGE"
          ? { ok: false, code: "FILE_TOO_LARGE", message: "Ukuran hasil dekompresi file .xlsx melebihi batas aman." }
          : { ok: false, code: "CORRUPTED_FILE", message: "Aliran data terkompresi .xlsx rusak." };
      }
      actualTotal += inflated.bytes;
    } else {
      return { ok: false, code: "CORRUPTED_FILE", message: "Metode kompresi arsip .xlsx tidak didukung." };
    }
  }

  return { ok: true, actualUncompressedBytes: actualTotal, entries: entryCount };
}
