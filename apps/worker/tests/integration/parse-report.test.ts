import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { auditOrders } from "@cek-potongan/audit-engine";
import { describe, expect, it } from "vitest";
import { parseReport } from "../../src/parser/parse-report.js";
import { loadExpectedAnswers, loadTestRules } from "../../../../packages/audit-engine/tests/helpers/testdata-loader.js";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DOCS_DIR = path.resolve(CURRENT_DIR, "../../../../docs");

describe("parseReport integration with synthetic Shopee workbooks and auditOrders", () => {
  it("parses docs/Income_sintetis_shopee.xlsx and matches 100% of docs/kunci_jawaban.csv", async () => {
    const [xlsxBuffer, rules, expected] = await Promise.all([
      readFile(path.join(DOCS_DIR, "Income_sintetis_shopee.xlsx")),
      loadTestRules(path.join(DOCS_DIR, "aturan_uji.csv")),
      loadExpectedAnswers(path.join(DOCS_DIR, "kunci_jawaban.csv")),
    ]);

    const parsed = await parseReport({ fileName: "Income_sintetis_shopee.xlsx", buffer: xlsxBuffer });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.processedSheets).toEqual(["Penghasilan"]);
    expect(parsed.headerRowIndex).toBe(3);
    expect(parsed.orders).toHaveLength(200);
    expect(parsed.unknownFeeColumns).toEqual([]);
    expect(parsed.duplicateOrderNumbers).toEqual([]);
    expect(parsed.droppedColumns).toContain("Username (Pembeli)");
    expect(JSON.stringify(parsed.orders)).not.toContain("pembeli_rekaan_");

    const actual = auditOrders(parsed.orders, rules).map((r) => ({
      noPesanan: r.noPesanan,
      pemeriksaan: r.pemeriksaan,
      status: r.status,
      alasan: r.alasan,
      aktual: r.aktual,
      seharusnya: r.seharusnya,
      selisih: r.selisih,
    }));
    expect(actual).toEqual(expected);
  });

  it("parses docs/Income_uji2.xlsx and matches 100% of docs/kunci_jawaban2.csv", async () => {
    const [xlsxBuffer, rules, expected] = await Promise.all([
      readFile(path.join(DOCS_DIR, "Income_uji2.xlsx")),
      loadTestRules(path.join(DOCS_DIR, "aturan_uji2.csv")),
      loadExpectedAnswers(path.join(DOCS_DIR, "kunci_jawaban2.csv")),
    ]);

    const parsed = await parseReport({ fileName: "Income_uji2.xlsx", buffer: xlsxBuffer });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.orders).toHaveLength(200);
    expect(parsed.unknownFeeColumns).toEqual([]);
    expect(parsed.duplicateOrderNumbers).toEqual([]);

    const actual = auditOrders(parsed.orders, rules).map((r) => ({
      noPesanan: r.noPesanan,
      pemeriksaan: r.pemeriksaan,
      status: r.status,
      alasan: r.alasan,
      aktual: r.aktual,
      seharusnya: r.seharusnya,
      selisih: r.selisih,
    }));
    expect(actual).toEqual(expected);
  });

  it("does not flag total as selisih when Total Penghasilan already deducts an unknown fee column", async () => {
    const csv = new TextEncoder().encode(
      [
        "No. Pesanan,Kode SKU,Waktu Pesanan Dibuat,Harga Produk,Biaya Administrasi,Biaya Proses Pesanan,Biaya Iklan Khusus,Total Penghasilan",
        "ORD-UNK-1,BJU-01,2026-11-05,85000,-3400,-1250,-5000,75350",
      ].join("\n"),
    );

    const rules = await loadTestRules(path.join(DOCS_DIR, "aturan_uji.csv"));
    const parsed = await parseReport({ fileName: "unknown-fee-total.csv", buffer: csv });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.unknownFeeFindings).toHaveLength(1);
    expect(parsed.unknownFeeFindings[0]?.status).toBe("tidak_dapat_dipastikan");

    const auditResults = auditOrders(parsed.orders, rules);
    const totalCheck = auditResults.find((r) => r.pemeriksaan === "total");
    expect(totalCheck?.status).toBe("sesuai");
    expect(totalCheck?.selisih).toBe(0);
  });

  it("handles positive unknown fee value when Total Penghasilan matches signed sum", async () => {
    const csv = new TextEncoder().encode(
      [
        "No. Pesanan,Kode SKU,Waktu Pesanan Dibuat,Harga Produk,Biaya Administrasi,Biaya Proses Pesanan,Biaya Penyesuaian Positif,Total Penghasilan",
        "ORD-POS-1,BJU-01,2026-11-05,85000,-3400,-1250,2000,82350",
      ].join("\n"),
    );

    const rules = await loadTestRules(path.join(DOCS_DIR, "aturan_uji.csv"));
    const parsed = await parseReport({ fileName: "positive-unknown-fee.csv", buffer: csv });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.unknownFeeFindings[0]?.aktual).toBe(2000);
    const totalCheck = auditOrders(parsed.orders, rules).find((r) => r.pemeriksaan === "total");
    expect(totalCheck?.status).toBe("sesuai");
    expect(totalCheck?.seharusnya).toBe(82350);
    expect(totalCheck?.selisih).toBe(0);
  });

  it("marks total as tidak_dapat_dipastikan (not selisih) when unknown fee exists and Total Penghasilan does not match", async () => {
    const csv = new TextEncoder().encode(
      [
        "No. Pesanan,Kode SKU,Waktu Pesanan Dibuat,Harga Produk,Biaya Administrasi,Biaya Proses Pesanan,Biaya Iklan Khusus,Total Penghasilan",
        "ORD-MIS-1,BJU-01,2026-11-05,85000,-3400,-1250,-5000,74000",
      ].join("\n"),
    );

    const rules = await loadTestRules(path.join(DOCS_DIR, "aturan_uji.csv"));
    const parsed = await parseReport({ fileName: "mismatch-unknown-fee.csv", buffer: csv });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const totalCheck = auditOrders(parsed.orders, rules).find((r) => r.pemeriksaan === "total");
    expect(totalCheck?.status).toBe("tidak_dapat_dipastikan");
    expect(totalCheck?.seharusnya).toBeNull();
    expect(totalCheck?.selisih).toBeNull();
  });

  it("marks total as tidak_dapat_dipastikan when unknown fee cell is not a valid number", async () => {
    const csv = new TextEncoder().encode(
      [
        "No. Pesanan,Kode SKU,Waktu Pesanan Dibuat,Harga Produk,Biaya Administrasi,Biaya Proses Pesanan,Biaya Iklan Khusus,Total Penghasilan",
        "ORD-NAN-1,BJU-01,2026-11-05,85000,-3400,-1250,bukan_angka,75350",
      ].join("\n"),
    );

    const rules = await loadTestRules(path.join(DOCS_DIR, "aturan_uji.csv"));
    const parsed = await parseReport({ fileName: "non-numeric-unknown-fee.csv", buffer: csv });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.unknownFeeFindings[0]?.status).toBe("tidak_dapat_dipastikan");
    expect(parsed.unknownFeeFindings[0]?.aktual).toBeNull();

    const totalCheck = auditOrders(parsed.orders, rules).find((r) => r.pemeriksaan === "total");
    expect(totalCheck?.status).toBe("tidak_dapat_dipastikan");
    expect(totalCheck?.seharusnya).toBeNull();
    expect(totalCheck?.selisih).toBeNull();
  });
});
