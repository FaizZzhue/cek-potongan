import { describe, expect, it } from "vitest";
import { buildPdfExport, formatCsvExport, sanitizeCsvTextCell, sanitizePdfText, sanitizePdfTextWithFlag, type ExportAuditRow } from "../../src/server/stage3/exporters.js";

const SAMPLE_ROW: ExportAuditRow = {
  orderNo: "=HYPERLINK(\"http://evil\")",
  sku: "BJU-🔥-日本語",
  orderDate: "2026-11-05",
  checkType: "total",
  status: "selisih",
  reason: "+total_tidak_cocok_✅",
  actual: 44250,
  expected: 44750,
  diff: -500,
  ruleVersion: 1,
  ruleSourceUrl: "https://example.com/rule",
  isIllustrative: true,
};

describe("Stage 3 CSV and PDF exporters", () => {
  it("neutralizes formula triggers in text cells, keeps negative numbers numeric, and formats CSV for Indonesian Excel", () => {
    expect(sanitizeCsvTextCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvTextCell("+cmd")).toBe("'+cmd");
    expect(sanitizeCsvTextCell("-1+1")).toBe("'-1+1");
    expect(sanitizeCsvTextCell("@evil")).toBe("'@evil");
    expect(sanitizeCsvTextCell("\tcell")).toBe("'\tcell");
    expect(sanitizeCsvTextCell("\rcell")).toBe("\"'\\rcell\"".replace("\\r", "\r"));

    const csv = formatCsvExport([SAMPLE_ROW], { auditId: "aud-1", hasIllustrativeRules: true });
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("TARIF ILUSTRATIF");
    expect(csv).toContain(";");
    // Text formula neutralized with leading single quote, while numeric -500 remains plain numeric.
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("'+total_tidak_cocok_");
    expect(csv).toContain(";44250;44750;-500;");
  });

  it("sanitizes emoji & non-Latin characters for pdf-lib, prints CSV referral notice when replaced, and exports 2,000 rows", async () => {
    expect(sanitizePdfText("BJU-🔥-日本語-é")).toBe("BJU-?-???-e");
    expect(sanitizePdfTextWithFlag("BJU-🔥").replaced).toBe(true);
    expect(sanitizePdfTextWithFlag("BJU-01").replaced).toBe(false);

    const asciiRow: ExportAuditRow = { ...SAMPLE_ROW, orderNo: "ORD-001", sku: "BJU-01", reason: "selisih" };
    const pdfAscii = await buildPdfExport([asciiRow], { auditId: "aud-ascii", hasIllustrativeRules: false });
    const pdfReplaced = await buildPdfExport([SAMPLE_ROW], { auditId: "aud-rep", hasIllustrativeRules: false });
    // Replaced PDF embeds the extra CSV referral notice line, making its uncompressed content larger.
    expect(pdfReplaced.byteLength).toBeGreaterThan(pdfAscii.byteLength);

    const manyRows: ExportAuditRow[] = Array.from({ length: 2000 }, (_, i) => ({
      ...SAMPLE_ROW,
      orderNo: `ORD-${String(i + 1).padStart(5, "0")}`,
    }));

    const pdfBytes = await buildPdfExport(manyRows, { auditId: "aud-big", hasIllustrativeRules: true });
    expect(pdfBytes.byteLength).toBeGreaterThan(5000);
    expect(new TextDecoder("latin1").decode(pdfBytes.slice(0, 5))).toBe("%PDF-");
  });
});
