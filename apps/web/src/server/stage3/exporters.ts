import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface ExportAuditRow {
  readonly orderNo: string;
  readonly sku: string | null;
  readonly orderDate: string;
  readonly checkType: string;
  readonly status: string;
  readonly reason: string;
  readonly actual: number | null;
  readonly expected: number | null;
  readonly diff: number | null;
  readonly ruleVersion: number | null;
  readonly ruleSourceUrl: string | null;
  readonly isIllustrative: boolean;
}

export interface ExportMetadata {
  readonly auditId: string;
  readonly hasIllustrativeRules: boolean;
}

const FORMULA_TRIGGER_PATTERN = /^[=+\-@\t\r]/;
const CSV_DELIMITER = ";";
const ILLUSTRATIVE_NOTICE = "TARIF ILUSTRATIF - DATA UJI BUKAN TARIF RESMI";
const PDF_REPLACEMENT_NOTICE = "CATATAN: Sebagian karakter non-Latin/emoji pada nomor pesanan atau SKU diganti '?'. Gunakan ekspor CSV (UTF-8) untuk data asli lengkap.";

export function sanitizeCsvTextCell(raw: string): string {
  const safe = FORMULA_TRIGGER_PATTERN.test(raw) ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  if (escaped.includes(CSV_DELIMITER) || escaped.includes('"') || escaped.includes("\n") || escaped.includes("\r")) {
    return `"${escaped}"`;
  }
  return escaped;
}

function formatNumericCell(value: number | null): string {
  return value === null ? "" : String(value);
}

export function formatCsvExport(rows: readonly ExportAuditRow[], meta: ExportMetadata): string {
  const lines: string[] = [];
  if (meta.hasIllustrativeRules) {
    lines.push(sanitizeCsvTextCell(ILLUSTRATIVE_NOTICE));
  }

  const headers = [
    "No. Pesanan",
    "SKU",
    "Tanggal",
    "Jenis Pemeriksaan",
    "Status",
    "Alasan",
    "Aktual (Rp)",
    "Seharusnya (Rp)",
    "Selisih (Rp)",
    "Versi Aturan",
    "Sumber Aturan",
    "Tarif Ilustratif",
  ];
  lines.push(headers.map(sanitizeCsvTextCell).join(CSV_DELIMITER));

  for (const row of rows) {
    lines.push(
      [
        sanitizeCsvTextCell(row.orderNo),
        sanitizeCsvTextCell(row.sku ?? ""),
        sanitizeCsvTextCell(row.orderDate),
        sanitizeCsvTextCell(row.checkType),
        sanitizeCsvTextCell(row.status),
        sanitizeCsvTextCell(row.reason),
        formatNumericCell(row.actual),
        formatNumericCell(row.expected),
        formatNumericCell(row.diff),
        row.ruleVersion === null ? "" : String(row.ruleVersion),
        sanitizeCsvTextCell(row.ruleSourceUrl ?? ""),
        sanitizeCsvTextCell(row.isIllustrative ? "ya" : "tidak"),
      ].join(CSV_DELIMITER),
    );
  }

  // UTF-8 BOM + semicolon delimiter ensures direct opening in Indonesian-locale Excel.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

// Standard PDF Helvetica font only encodes WinAnsi characters; normalize & replace unsupported glyphs safely.
export function sanitizePdfTextWithFlag(raw: string): { readonly text: string; readonly replaced: boolean } {
  const normalized = raw.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  let result = "";
  let replaced = false;
  for (const char of normalized) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= 0x20 && code <= 0x7e) {
      result += char;
    } else if (code === 0x09 || code === 0x0a || code === 0x0d) {
      result += " ";
    } else {
      result += "?";
      replaced = true;
    }
  }
  return { text: result, replaced };
}

export function sanitizePdfText(raw: string): string {
  return sanitizePdfTextWithFlag(raw).text;
}

export async function buildPdfExport(rows: readonly ExportAuditRow[], meta: ExportMetadata): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  let hadIdentifierReplacement = false;
  const formattedLines = rows.map((row) => {
    const safeOrder = sanitizePdfTextWithFlag(row.orderNo);
    const safeSku = sanitizePdfTextWithFlag(row.sku ?? "-");
    if (safeOrder.replaced || safeSku.replaced) hadIdentifierReplacement = true;
    return sanitizePdfText(
      `${safeOrder.text} | ${safeSku.text} | ${row.checkType} | ${row.status} | ${row.actual ?? "-"} | ${row.expected ?? "-"} | ${row.diff ?? "-"} | ${row.reason || "-"}`,
    ).slice(0, 108);
  });

  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 36;
  const lineHeight = 14;
  const bottomLimit = 44;

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - 40;

  const drawHeader = (isFirstPage: boolean) => {
    y = pageHeight - 40;
    page.drawText(sanitizePdfText(`Berkas Klarifikasi Audit CekPotongan (${meta.auditId})`), { x: marginX, y, size: 12, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
    y -= 18;
    if (meta.hasIllustrativeRules) {
      page.drawText(ILLUSTRATIVE_NOTICE, { x: marginX, y, size: 9, font: fontBold, color: rgb(0.7, 0.25, 0.05) });
      y -= 15;
    }
    if (hadIdentifierReplacement) {
      page.drawText(PDF_REPLACEMENT_NOTICE, { x: marginX, y, size: 8, font: fontBold, color: rgb(0.55, 0.2, 0.05) });
      y -= 14;
    }
    if (isFirstPage) {
      page.drawText(sanitizePdfText(`Total baris diekspor: ${rows.length}`), { x: marginX, y, size: 9, font: fontRegular, color: rgb(0.2, 0.25, 0.33) });
      y -= 16;
    }
    page.drawText("Pesanan | SKU | Jenis | Status | Aktual | Seharusnya | Selisih | Alasan", { x: marginX, y, size: 8, font: fontBold, color: rgb(0.1, 0.1, 0.1) });
    y -= lineHeight;
  };

  drawHeader(true);

  for (const line of formattedLines) {
    if (y < bottomLimit) {
      page = doc.addPage([pageWidth, pageHeight]);
      drawHeader(false);
    }
    page.drawText(line, { x: marginX, y, size: 8, font: fontRegular, color: rgb(0.1, 0.1, 0.1) });
    y -= lineHeight;
  }

  return doc.save();
}
