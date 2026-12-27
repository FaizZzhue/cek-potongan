import ExcelJS from "exceljs";
import type { ParseReportFailure, RawSheetData } from "./types.js";
import { verifyXlsxDecompressionBounds } from "./zip-guard.js";

const TARGET_SHEET_PREFIX = "penghasilan";

function unwrapExcelCellValue(value: ExcelJS.CellValue): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "object") {
    if ("result" in value) return value.result ?? null;
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("");
    }
    if ("text" in value && typeof value.text === "string") return value.text;
  }
  return null;
}

function extractSheetRows(sheet: ExcelJS.Worksheet, remainingBudget: number): { ok: true; rows: unknown[][] } | ParseReportFailure {
  const rows: unknown[][] = [];
  const rowCount = sheet.rowCount;
  if (rowCount > remainingBudget) {
    return { ok: false, code: "ROW_LIMIT_EXCEEDED", message: `Jumlah baris pada sheet "${sheet.name}" melebihi batas maksimal yang diizinkan.` };
  }

  for (let r = 1; r <= rowCount; r += 1) {
    const row = sheet.getRow(r);
    const colCount = Math.max(row.cellCount, sheet.columnCount);
    const values: unknown[] = [];
    for (let c = 1; c <= colCount; c += 1) {
      values.push(unwrapExcelCellValue(row.getCell(c).value));
    }
    rows.push(values);
  }
  return { ok: true, rows };
}

export async function readXlsxBuffer(buffer: Uint8Array, maxRows: number): Promise<{ ok: true; sheets: RawSheetData[] } | ParseReportFailure> {
  const zipCheck = await verifyXlsxDecompressionBounds(buffer);
  if (!zipCheck.ok) return zipCheck;

  const workbook = new ExcelJS.Workbook();
  try {
    const nodeBuffer = Buffer.from(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    await workbook.xlsx.load(nodeBuffer as unknown as ExcelJS.Buffer);
  } catch {
    return { ok: false, code: "CORRUPTED_FILE", message: "File .xlsx rusak atau tidak dapat dibaca." };
  }

  const matchingSheets = workbook.worksheets.filter((ws) =>
    ws.name.trim().toLowerCase().startsWith(TARGET_SHEET_PREFIX),
  );
  if (matchingSheets.length === 0) {
    return { ok: false, code: "HEADER_NOT_FOUND", message: 'Tidak ditemukan sheet berawalan "Penghasilan" pada file .xlsx.' };
  }

  const sheets: RawSheetData[] = [];
  let totalReadRows = 0;
  const hardRowBudget = maxRows + 20 * matchingSheets.length;

  for (const ws of matchingSheets) {
    const extracted = extractSheetRows(ws, hardRowBudget - totalReadRows);
    if (!extracted.ok) return extracted;
    totalReadRows += extracted.rows.length;
    sheets.push({ name: ws.name, rows: extracted.rows });
  }

  return { ok: true, sheets };
}
