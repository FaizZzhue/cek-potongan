import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import type { AuditRule, AuditStatus, CheckType, OrderRow } from "../../src/types.js";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const DOCS_DIR = path.resolve(CURRENT_DIR, "../../../../docs");

export interface ExpectedAnswerRow {
  readonly noPesanan: string;
  readonly pemeriksaan: CheckType;
  readonly status: AuditStatus;
  readonly alasan: string;
  readonly aktual: number;
  readonly seharusnya: number | null;
  readonly selisih: number | null;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (char === "," && !inQuotes) {
      fields.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  fields.push(current);
  return fields;
}

function parseCsvRecords(content: string): Array<Record<string, string>> {
  const lines = content
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "");

  const headerLine = lines[0];
  if (!headerLine) {
    return [];
  }
  const headers = parseCsvLine(headerLine);
  const records: Array<Record<string, string>> = [];

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line) {
      continue;
    }
    const values = parseCsvLine(line);
    const record: Record<string, string> = {};
    for (let col = 0; col < headers.length; col += 1) {
      const key = headers[col];
      if (key !== undefined) {
        record[key] = values[col] ?? "";
      }
    }
    records.push(record);
  }
  return records;
}

function toStringCell(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "string") {
    return value.trim();
  }
  if (typeof value === "number") {
    return String(value);
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).trim();
}

function toIntegerCell(value: ExcelJS.CellValue): number {
  if (typeof value === "number") {
    return Math.trunc(value);
  }
  const parsed = Number(toStringCell(value).replace(/,/g, ""));
  return Number.isFinite(parsed) ? Math.trunc(parsed) : Number.NaN;
}

export async function loadSyntheticShopeeOrders(
  xlsxPath = path.join(DOCS_DIR, "Income_sintetis_shopee.xlsx"),
): Promise<OrderRow[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(xlsxPath);

  const sheet = workbook.getWorksheet("Penghasilan");
  if (!sheet) {
    throw new Error('Sheet "Penghasilan" tidak ditemukan pada file uji.');
  }

  const headerIndex = new Map<string, number>();
  sheet.getRow(3).eachCell((cell, colNumber) => {
    headerIndex.set(toStringCell(cell.value), colNumber);
  });

  const getCell = (row: ExcelJS.Row, columnName: string): ExcelJS.CellValue => {
    const col = headerIndex.get(columnName);
    if (!col) {
      throw new Error(`Kolom "${columnName}" tidak ditemukan di header baris 3.`);
    }
    return row.getCell(col).value;
  };

  const orders: OrderRow[] = [];
  for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const noPesanan = toStringCell(getCell(row, "No. Pesanan"));
    if (noPesanan === "") {
      continue;
    }

    orders.push({
      noPesanan,
      sku: toStringCell(getCell(row, "Kode SKU (asumsi)")),
      jumlah: toIntegerCell(getCell(row, "Jumlah (asumsi)")),
      tanggalPesanan: toStringCell(getCell(row, "Waktu Pesanan Dibuat")),
      tanggalDanaDilepaskan: toStringCell(getCell(row, "Tanggal Dana Dilepaskan")),
      hargaProduk: toIntegerCell(getCell(row, "Harga Produk")),
      pengembalianDana: toIntegerCell(
        getCell(row, "Jumlah Pengembalian Dana ke Pembeli"),
      ),
      biayaAdministrasi: toIntegerCell(
        getCell(row, "Biaya Administrasi (termasuk PPN 11%)"),
      ),
      biayaProsesPesanan: toIntegerCell(getCell(row, "Biaya Proses Pesanan")),
      biayaProgram: toIntegerCell(getCell(row, "Biaya Program (sintetis)")),
      totalPenghasilan: toIntegerCell(getCell(row, "Total Penghasilan")),
    });
  }

  return orders;
}

export async function loadTestRules(
  csvPath = path.join(DOCS_DIR, "aturan_uji.csv"),
): Promise<AuditRule[]> {
  const raw = await readFile(csvPath, "utf8");
  return parseCsvRecords(raw).map((record) => ({
    jenis: record["jenis"] ?? "",
    kunci: record["kunci"] ?? "",
    nilai: record["nilai"] ?? "",
    berlakuMulai: record["berlaku_mulai"] ?? "",
    catatan: record["catatan"] ?? "",
  }));
}

function parseOptionalInteger(value: string | undefined): number | null {
  if (!value || value.trim() === "") {
    return null;
  }
  return Number.parseInt(value, 10);
}

export async function loadExpectedAnswers(
  csvPath = path.join(DOCS_DIR, "kunci_jawaban.csv"),
): Promise<ExpectedAnswerRow[]> {
  const raw = await readFile(csvPath, "utf8");
  return parseCsvRecords(raw).map((record) => ({
    noPesanan: record["no_pesanan"] ?? "",
    pemeriksaan: (record["pemeriksaan"] ?? "") as CheckType,
    status: (record["status"] ?? "") as AuditStatus,
    alasan: record["alasan"] ?? "",
    aktual: Number.parseInt(record["aktual"] ?? "0", 10),
    seharusnya: parseOptionalInteger(record["seharusnya"]),
    selisih: parseOptionalInteger(record["selisih"]),
  }));
}
