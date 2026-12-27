import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { parseReport } from "../../src/parser/parse-report.js";

function toCsvBuffer(lines: readonly string[]): Uint8Array {
  return new TextEncoder().encode(lines.join("\n"));
}

async function buildXlsxBuffer(build: (wb: ExcelJS.Workbook) => void): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  build(wb);
  const arrayBuffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(arrayBuffer);
}

describe("parseReport rules and edge cases", () => {
  it("parses semicolon CSV with Indonesian numbers (-1.250) and strips buyer PII via allowlist", async () => {
    const csv = toCsvBuffer([
      "Catatan baris 1",
      "No. Pesanan;Lihat berdasarkan;Kode SKU;Waktu Pesanan Dibuat;Harga Produk;Biaya Administrasi;Biaya Proses Pesanan;Total Penghasilan;Username (Pembeli);Alamat Pembeli",
      "ORD-1;Order;BJU-01;2026-11-05;85.000;-3.400;-1.250;80.350;budi_rahasia;Jl. Merdeka 10",
    ]);

    const result = await parseReport({ fileName: "laporan.csv", buffer: csv });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.headerRowIndex).toBe(2);
    expect(result.orders).toHaveLength(1);
    expect(result.orders[0]?.hargaProduk).toBe(85000);
    expect(result.orders[0]?.biayaAdministrasi).toBe(-3400);
    expect(result.orders[0]?.biayaProsesPesanan).toBe(-1250);
    expect(result.orders[0]?.totalPenghasilan).toBe(80350);
    expect(result.droppedColumns).toEqual(["Username (Pembeli)", "Alamat Pembeli"]);
    expect(JSON.stringify(result.orders)).not.toContain("budi_rahasia");
    expect(JSON.stringify(result.orders)).not.toContain("Jl. Merdeka 10");
  });

  it("reports unknown fee columns as tidak_dapat_dipastikan instead of silently ignoring them", async () => {
    const csv = toCsvBuffer([
      "No. Pesanan,Kode SKU,Waktu Pesanan Dibuat,Harga Produk,Biaya Administrasi,Biaya Proses Pesanan,Biaya Iklan Khusus,Total Penghasilan",
      "ORD-9,BJU-01,2026-11-05,85000,-3400,-1250,-5000,75350",
    ]);

    const result = await parseReport({ fileName: "unknown-fee.csv", buffer: csv });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.unknownFeeColumns).toEqual(["Biaya Iklan Khusus"]);
    expect(result.unknownFeeFindings).toEqual([
      {
        noPesanan: "ORD-9",
        kolom: "Biaya Iklan Khusus",
        status: "tidak_dapat_dipastikan",
        alasan: "kolom_biaya_tidak_dikenal",
        aktual: -5000,
        seharusnya: null,
        selisih: null,
        versiAturan: null,
      },
    ]);
  });

  it("rejects empty or non-numeric fee cells without leaking row content in error messages", async () => {
    const csv = toCsvBuffer([
      "No. Pesanan,Kode SKU,Waktu Pesanan Dibuat,Harga Produk,Biaya Administrasi,Biaya Proses Pesanan,Total Penghasilan,Username (Pembeli)",
      "ORD-ERR,BJU-01,2026-11-05,85000,,-1250,83750,rahasia_pembeli_99",
    ]);

    const emptyFee = await parseReport({ fileName: "empty-fee.csv", buffer: csv });
    expect(emptyFee.ok).toBe(false);
    if (!emptyFee.ok) {
      expect(emptyFee.code).toBe("INVALID_FEE_VALUE");
      expect(emptyFee.message).not.toContain("rahasia_pembeli_99");
      expect(emptyFee.message).not.toContain("ORD-ERR");
    }

    const ambiguousCsv = toCsvBuffer([
      "No. Pesanan;Kode SKU;Waktu Pesanan Dibuat;Harga Produk;Biaya Administrasi;Biaya Proses Pesanan;Total Penghasilan",
      "ORD-AMB;BJU-01;2026-11-05;85.000;-1.25;-1.250;80.000",
    ]);
    const ambResult = await parseReport({ fileName: "ambiguous.csv", buffer: ambiguousCsv });
    expect(ambResult.ok).toBe(false);
    if (!ambResult.ok) {
      expect(ambResult.code).toBe("AMBIGUOUS_NUMBER");
      expect(ambResult.message).not.toContain("-1.25");
      expect(ambResult.message).not.toContain("ORD-AMB");
    }
  });

  it("returns MAPPING_REQUIRED for unrecognized columns and succeeds with manualMapping (blocking PII columns)", async () => {
    const csv = toCsvBuffer([
      "ID Transaksi,Kode SKU,Waktu Pesanan Dibuat,Harga Produk,Potongan Admin Asing,Biaya Proses Pesanan,Total Penghasilan,Username (Pembeli)",
      "ORD-M1,BJU-01,2026-11-05,85000,-3400,-1250,80350,pembeli_1",
    ]);

    const missing = await parseReport({ fileName: "custom.csv", buffer: csv });
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.code).toBe("MAPPING_REQUIRED");
      expect(missing.missingFields).toEqual(["noPesanan", "biayaAdministrasi"]);
      expect(missing.detectedHeaders).not.toContain("Username (Pembeli)");
    }

    const piiAttempt = await parseReport({
      fileName: "custom.csv",
      buffer: csv,
      manualMapping: { noPesanan: "Username (Pembeli)", biayaAdministrasi: "Potongan Admin Asing" },
    });
    expect(piiAttempt.ok).toBe(false);
    if (!piiAttempt.ok) expect(piiAttempt.code).toBe("PII_COLUMN_NOT_ALLOWED");

    const mapped = await parseReport({
      fileName: "custom.csv",
      buffer: csv,
      manualMapping: { noPesanan: "ID Transaksi", biayaAdministrasi: "Potongan Admin Asing" },
    });
    expect(mapped.ok).toBe(true);
    if (mapped.ok) expect(mapped.orders[0]?.noPesanan).toBe("ORD-M1");
  });

  it("processes only Order rows across all Penghasilan* sheets, reads Excel Date cells safely, reports duplicates, and enforces maxRows", async () => {
    const headers = ["No. Pesanan", "Lihat berdasarkan", "Kode SKU", "Waktu Pesanan Dibuat", "Harga Produk", "Biaya Administrasi", "Biaya Proses Pesanan", "Total Penghasilan"];
    const buffer = await buildXlsxBuffer((wb) => {
      const summary = wb.addWorksheet("Summary");
      summary.addRow(["Ringkasan", 1000]);

      const p1 = wb.addWorksheet("Penghasilan");
      p1.addRow(["Catatan"]);
      p1.addRow(headers);
      p1.addRow(["ORD-10", "Order", "BJU-01", new Date(Date.UTC(2026, 9, 25)), 85000, -6800, -1250, 76950]);
      p1.addRow(["ORD-REF", "Refund", "BJU-01", new Date(Date.UTC(2026, 9, 25)), 85000, 0, 0, 0]);

      const p2 = wb.addWorksheet("Penghasilan 2");
      p2.addRow(headers);
      p2.addRow(["ORD-10", "Order", "BJU-01", "2026-10-26", 85000, -6800, -1250, 76950]);
      p2.addRow(["ORD-11", "Order", "BJU-02", "2026-10-27", 120000, -9600, -1250, 109150]);
    });

    const parsed = await parseReport({ fileName: "multi.xlsx", buffer });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.processedSheets).toEqual(["Penghasilan", "Penghasilan 2"]);
      expect(parsed.orders).toHaveLength(3);
      expect(parsed.orders[0]?.tanggalPesanan).toBe("2026-10-25");
      expect(parsed.skippedNonOrderRows).toBe(1);
      expect(parsed.duplicateOrderNumbers).toEqual(["ORD-10"]);
    }

    const capped = await parseReport({ fileName: "multi.xlsx", buffer, maxRows: 2 });
    expect(capped.ok).toBe(false);
    if (!capped.ok) expect(capped.code).toBe("ROW_LIMIT_EXCEEDED");
  });
});
