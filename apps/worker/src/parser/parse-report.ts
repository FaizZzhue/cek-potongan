import type { OrderRow } from "@cek-potongan/audit-engine";
import { readCsvBuffer } from "./csv-reader.js";
import { validateFileBeforeRead } from "./file-validator.js";
import { findHeaderRow, resolveColumnMapping } from "./header-detector.js";
import { isLikelyFeeHeader } from "./pii-stripper.js";
import { extractOrderRow, type UnknownFeeColumnRef } from "./row-extractor.js";
import { DEFAULT_MAX_ROWS, type ColumnMapping, type ParseReportFailure, type ParseReportInput, type ParseReportResult, type RawSheetData, type UnknownFeeFinding } from "./types.js";
import { cellToTrimmedString } from "./value-parser.js";
import { readXlsxBuffer } from "./xlsx-reader.js";

function isBlankRow(row: readonly unknown[]): boolean {
  return row.every((cell) => cellToTrimmedString(cell) === "");
}

interface SheetProcessState {
  readonly orders: OrderRow[];
  readonly unknownFeeFindings: UnknownFeeFinding[];
  readonly unknownFeeColumnSet: Set<string>;
  readonly droppedColumnSet: Set<string>;
  readonly seenOrderNumbers: Set<string>;
  readonly duplicateOrderSet: Set<string>;
  skippedNonOrderRows: number;
  totalOrderRowsProcessed: number;
}

function classifyUnmappedColumns(
  headers: readonly string[],
  groupHeaders: readonly string[],
  mapping: ColumnMapping,
  state: SheetProcessState,
): UnknownFeeColumnRef[] {
  const mappedHeaders = new Set(Object.values(mapping).filter((v): v is string => Boolean(v)));
  const unknownFeeColumns: UnknownFeeColumnRef[] = [];

  for (let i = 0; i < headers.length; i += 1) {
    const header = headers[i];
    if (!header || mappedHeaders.has(header)) continue;
    if (isLikelyFeeHeader(header, groupHeaders[i] ?? "")) {
      unknownFeeColumns.push({ header, index: i });
      state.unknownFeeColumnSet.add(header);
    } else {
      state.droppedColumnSet.add(header);
    }
  }
  return unknownFeeColumns;
}

function processSingleSheet(
  sheet: RawSheetData,
  manualMapping: ColumnMapping | undefined,
  maxRows: number,
  state: SheetProcessState,
): { ok: true; headerRowIndex: number; appliedMapping: ColumnMapping } | ParseReportFailure {
  const headerInfo = findHeaderRow(sheet.rows, manualMapping);
  if (!headerInfo) {
    return { ok: false, code: "HEADER_NOT_FOUND", message: `Baris header tidak ditemukan pada sheet "${sheet.name}".` };
  }

  const resolved = resolveColumnMapping(headerInfo.headers, manualMapping);
  if (!resolved.ok) return resolved;

  const { mapping, headerToIndex } = resolved;
  const unknownFeeColumns = classifyUnmappedColumns(headerInfo.headers, headerInfo.groupHeaders, mapping, state);
  const typeColIdx = mapping.lihatBerdasarkan ? headerToIndex.get(mapping.lihatBerdasarkan) : undefined;
  const orderColIdx = headerToIndex.get(mapping.noPesanan!);

  for (let r = headerInfo.headerRowIndex + 1; r < sheet.rows.length; r += 1) {
    const row = sheet.rows[r];
    if (!row || isBlankRow(row)) continue;

    if (typeColIdx !== undefined && cellToTrimmedString(row[typeColIdx]).toLowerCase() !== "order") {
      state.skippedNonOrderRows += 1;
      continue;
    }

    const noPesanan = orderColIdx === undefined ? "" : cellToTrimmedString(row[orderColIdx]);
    if (noPesanan === "") continue;

    state.totalOrderRowsProcessed += 1;
    if (state.totalOrderRowsProcessed > maxRows) {
      return { ok: false, code: "ROW_LIMIT_EXCEEDED", message: `Jumlah baris pesanan melebihi batas maksimal ${maxRows} baris.` };
    }

    if (state.seenOrderNumbers.has(noPesanan)) {
      state.duplicateOrderSet.add(noPesanan);
    } else {
      state.seenOrderNumbers.add(noPesanan);
    }

    const extracted = extractOrderRow(row, noPesanan, {
      sheetName: sheet.name,
      rowNumber: r + 1,
      mapping,
      headerToIndex,
      unknownFeeColumns,
    });
    if (!extracted.ok) return extracted;

    state.orders.push(extracted.order);
    state.unknownFeeFindings.push(...extracted.unknownFeeFindings);
  }

  return { ok: true, headerRowIndex: headerInfo.headerRowIndex + 1, appliedMapping: mapping };
}

export async function parseReport(input: ParseReportInput): Promise<ParseReportResult> {
  const validation = validateFileBeforeRead(input.fileName, input.buffer);
  if (!validation.ok) return validation;

  const maxRows = input.maxRows ?? DEFAULT_MAX_ROWS;
  const loaded = validation.ext === ".xlsx" ? await readXlsxBuffer(input.buffer, maxRows) : readCsvBuffer(input.buffer, maxRows);
  if (!loaded.ok) return loaded;

  const state: SheetProcessState = {
    orders: [],
    unknownFeeFindings: [],
    unknownFeeColumnSet: new Set(),
    droppedColumnSet: new Set(),
    seenOrderNumbers: new Set(),
    duplicateOrderSet: new Set(),
    skippedNonOrderRows: 0,
    totalOrderRowsProcessed: 0,
  };

  let firstHeaderRowIndex = 0;
  let firstMapping: ColumnMapping = {};
  const processedSheets: string[] = [];

  for (const sheet of loaded.sheets) {
    const sheetResult = processSingleSheet(sheet, input.manualMapping, maxRows, state);
    if (!sheetResult.ok) return sheetResult;
    if (processedSheets.length === 0) {
      firstHeaderRowIndex = sheetResult.headerRowIndex;
      firstMapping = sheetResult.appliedMapping;
    }
    processedSheets.push(sheet.name);
  }

  return {
    ok: true,
    orders: state.orders,
    unknownFeeFindings: state.unknownFeeFindings,
    unknownFeeColumns: [...state.unknownFeeColumnSet],
    duplicateOrderNumbers: [...state.duplicateOrderSet],
    skippedNonOrderRows: state.skippedNonOrderRows,
    processedSheets,
    headerRowIndex: firstHeaderRowIndex,
    appliedMapping: firstMapping,
    droppedColumns: [...state.droppedColumnSet],
  };
}
