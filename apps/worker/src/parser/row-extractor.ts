import type { OrderRow, UnknownFeeItem } from "@cek-potongan/audit-engine";
import type { ColumnMapping, MappedField, ParseReportFailure, UnknownFeeFinding } from "./types.js";
import { cellToTrimmedString, parseDateCell, parseRupiahCell } from "./value-parser.js";

export interface UnknownFeeColumnRef {
  readonly header: string;
  readonly index: number;
}

export interface RowExtractionContext {
  readonly sheetName: string;
  readonly rowNumber: number;
  readonly mapping: ColumnMapping;
  readonly headerToIndex: ReadonlyMap<string, number>;
  readonly unknownFeeColumns: readonly UnknownFeeColumnRef[];
}

export type ExtractedRowResult =
  | { readonly ok: true; readonly order: OrderRow; readonly unknownFeeFindings: UnknownFeeFinding[] }
  | ParseReportFailure;

function getMappedCell(row: readonly unknown[], ctx: RowExtractionContext, field: MappedField): unknown {
  const columnName = ctx.mapping[field];
  if (!columnName) return undefined;
  const idx = ctx.headerToIndex.get(columnName);
  return idx === undefined ? undefined : row[idx];
}

function parseColumnAmount(raw: unknown, allowEmptyAsZero: boolean, sheetName: string, rowNumber: number, columnName: string): { ok: true; value: number } | ParseReportFailure {
  const parsed = parseRupiahCell(raw, allowEmptyAsZero);
  if (parsed.ok) return parsed;
  const detail = parsed.code === "AMBIGUOUS_NUMBER" ? "mengandung format angka yang ambigu" : "kosong atau bukan angka bulat yang valid";
  return { ok: false, code: parsed.code, message: `Nilai pada sheet "${sheetName}" baris ${rowNumber} kolom "${columnName}" ${detail}.` };
}

function extractUnknownFees(row: readonly unknown[], noPesanan: string, ctx: RowExtractionContext): { findings: UnknownFeeFinding[]; items: UnknownFeeItem[] } {
  const findings: UnknownFeeFinding[] = [];
  const items: UnknownFeeItem[] = [];
  for (const col of ctx.unknownFeeColumns) {
    const parsed = parseRupiahCell(row[col.index], false);
    if (!parsed.ok) {
      items.push({ nama: col.header, nilai: null });
      findings.push({ noPesanan, kolom: col.header, status: "tidak_dapat_dipastikan", alasan: "kolom_biaya_tidak_dikenal", aktual: null, seharusnya: null, selisih: null, versiAturan: null });
      continue;
    }
    if (parsed.value !== 0) {
      items.push({ nama: col.header, nilai: parsed.value });
      findings.push({ noPesanan, kolom: col.header, status: "tidak_dapat_dipastikan", alasan: "kolom_biaya_tidak_dikenal", aktual: parsed.value, seharusnya: null, selisih: null, versiAturan: null });
    }
  }
  return { findings, items };
}

export function extractOrderRow(row: readonly unknown[], noPesanan: string, ctx: RowExtractionContext): ExtractedRowResult {
  const tanggalPesanan = parseDateCell(getMappedCell(row, ctx, "tanggalPesanan"));
  if (!tanggalPesanan) {
    return { ok: false, code: "INVALID_DATE", message: `Tanggal tidak valid pada sheet "${ctx.sheetName}" baris ${ctx.rowNumber} kolom "${ctx.mapping.tanggalPesanan}".` };
  }

  const rawRelease = getMappedCell(row, ctx, "tanggalDanaDilepaskan");
  const tanggalDanaDilepaskan = ctx.mapping.tanggalDanaDilepaskan && cellToTrimmedString(rawRelease) !== ""
    ? (parseDateCell(rawRelease) ?? undefined)
    : undefined;

  const harga = parseColumnAmount(getMappedCell(row, ctx, "hargaProduk"), false, ctx.sheetName, ctx.rowNumber, ctx.mapping.hargaProduk!);
  if (!harga.ok) return harga;
  const admin = parseColumnAmount(getMappedCell(row, ctx, "biayaAdministrasi"), false, ctx.sheetName, ctx.rowNumber, ctx.mapping.biayaAdministrasi!);
  if (!admin.ok) return admin;
  const proses = parseColumnAmount(getMappedCell(row, ctx, "biayaProsesPesanan"), false, ctx.sheetName, ctx.rowNumber, ctx.mapping.biayaProsesPesanan!);
  if (!proses.ok) return proses;
  const total = parseColumnAmount(getMappedCell(row, ctx, "totalPenghasilan"), false, ctx.sheetName, ctx.rowNumber, ctx.mapping.totalPenghasilan!);
  if (!total.ok) return total;

  const program = ctx.mapping.biayaProgram
    ? parseColumnAmount(getMappedCell(row, ctx, "biayaProgram"), false, ctx.sheetName, ctx.rowNumber, ctx.mapping.biayaProgram)
    : { ok: true as const, value: 0 };
  if (!program.ok) return program;

  const refund = ctx.mapping.pengembalianDana
    ? parseColumnAmount(getMappedCell(row, ctx, "pengembalianDana"), true, ctx.sheetName, ctx.rowNumber, ctx.mapping.pengembalianDana)
    : { ok: true as const, value: 0 };
  if (!refund.ok) return refund;

  const jumlah = ctx.mapping.jumlah
    ? parseColumnAmount(getMappedCell(row, ctx, "jumlah"), true, ctx.sheetName, ctx.rowNumber, ctx.mapping.jumlah)
    : { ok: true as const, value: 1 };
  if (!jumlah.ok) return jumlah;

  const unknownFees = extractUnknownFees(row, noPesanan, ctx);

  return {
    ok: true,
    unknownFeeFindings: unknownFees.findings,
    order: {
      noPesanan,
      sku: cellToTrimmedString(getMappedCell(row, ctx, "sku")),
      jumlah: jumlah.value,
      tanggalPesanan,
      tanggalDanaDilepaskan,
      hargaProduk: harga.value,
      pengembalianDana: refund.value,
      biayaAdministrasi: admin.value,
      biayaProsesPesanan: proses.value,
      biayaProgram: program.value,
      totalPenghasilan: total.value,
      ...(unknownFees.items.length > 0 ? { biayaTakDikenal: unknownFees.items } : {}),
    },
  };
}
