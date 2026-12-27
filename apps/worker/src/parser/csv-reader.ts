import type { ParseReportFailure, RawSheetData } from "./types.js";

function countUnquotedDelimiter(line: string, delimiter: "," | ";"): number {
  let count = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      count += 1;
    }
  }
  return count;
}

export function detectCsvDelimiter(sampleLines: readonly string[]): "," | ";" {
  let commaScore = 0;
  let semicolonScore = 0;
  for (const line of sampleLines.slice(0, 10)) {
    commaScore += countUnquotedDelimiter(line, ",");
    semicolonScore += countUnquotedDelimiter(line, ";");
  }
  return semicolonScore > commaScore ? ";" : ",";
}

export function parseCsvLine(line: string, delimiter: "," | ";"): string[] {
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
    if (char === delimiter && !inQuotes) {
      fields.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  fields.push(current);
  return fields;
}

export function readCsvBuffer(buffer: Uint8Array, maxRows: number): { ok: true; sheets: RawSheetData[] } | ParseReportFailure {
  const text = new TextDecoder("utf-8").decode(buffer).replace(/^\uFEFF/, "");
  const rawLines = text.split(/\r?\n/);
  const nonEmptyLines = rawLines.filter((line) => line.trim() !== "");

  if (nonEmptyLines.length === 0) {
    return { ok: false, code: "CORRUPTED_FILE", message: "File .csv tidak berisi baris data." };
  }

  if (nonEmptyLines.length > maxRows + 20) {
    return { ok: false, code: "ROW_LIMIT_EXCEEDED", message: `Jumlah baris file melebihi batas maksimal ${maxRows} baris.` };
  }

  const delimiter = detectCsvDelimiter(nonEmptyLines);
  const rows = rawLines.map((line) => (line.trim() === "" ? [] : parseCsvLine(line, delimiter)));
  return { ok: true, sheets: [{ name: "CSV", rows }] };
}
