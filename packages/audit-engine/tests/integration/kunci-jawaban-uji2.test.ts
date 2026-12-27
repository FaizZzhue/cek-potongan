import path from "node:path";
import { describe, expect, it } from "vitest";
import { auditOrders } from "../../src/audit.js";
import { DOCS_DIR, loadExpectedAnswers, loadSyntheticShopeeOrders, loadTestRules, type ExpectedAnswerRow } from "../helpers/testdata-loader.js";

function keyOf(row: Pick<ExpectedAnswerRow, "noPesanan" | "pemeriksaan">): string {
  return `${row.noPesanan}|${row.pemeriksaan}`;
}

function rowsEqual(a: ExpectedAnswerRow, b: ExpectedAnswerRow): boolean {
  return (
    a.noPesanan === b.noPesanan &&
    a.pemeriksaan === b.pemeriksaan &&
    a.status === b.status &&
    a.alasan === b.alasan &&
    a.aktual === b.aktual &&
    a.seharusnya === b.seharusnya &&
    a.selisih === b.selisih
  );
}

describe("golden test against docs/kunci_jawaban2.csv", () => {
  it("matches all expected audit rows from Income_uji2.xlsx and aturan_uji2.csv", async () => {
    const [orders, rules, expected] = await Promise.all([
      loadSyntheticShopeeOrders(path.join(DOCS_DIR, "Income_uji2.xlsx")),
      loadTestRules(path.join(DOCS_DIR, "aturan_uji2.csv")),
      loadExpectedAnswers(path.join(DOCS_DIR, "kunci_jawaban2.csv")),
    ]);

    const actual: ExpectedAnswerRow[] = auditOrders(orders, rules).map((row) => ({
      noPesanan: row.noPesanan,
      pemeriksaan: row.pemeriksaan,
      status: row.status,
      alasan: row.alasan,
      aktual: row.aktual,
      seharusnya: row.seharusnya,
      selisih: row.selisih,
    }));

    const actualMap = new Map(actual.map((row) => [keyOf(row), row]));
    const expectedMap = new Map(expected.map((row) => [keyOf(row), row]));

    const diffs: Array<{
      key: string;
      actual: ExpectedAnswerRow | null;
      expected: ExpectedAnswerRow | null;
    }> = [];

    for (const expRow of expected) {
      const k = keyOf(expRow);
      const actRow = actualMap.get(k) ?? null;
      if (!actRow || !rowsEqual(actRow, expRow)) {
        diffs.push({ key: k, actual: actRow, expected: expRow });
      }
    }

    for (const actRow of actual) {
      const k = keyOf(actRow);
      if (!expectedMap.has(k)) {
        diffs.push({ key: k, actual: actRow, expected: null });
      }
    }

    if (diffs.length > 0) {
      const summary = diffs
        .map(
          (d) =>
            `${d.key}\n  actual  : ${JSON.stringify(d.actual)}\n  expected: ${JSON.stringify(d.expected)}`,
        )
        .join("\n");
      expect.fail(
        `Ditemukan ${diffs.length} baris berbeda dari ${expected.length} baris kunci_jawaban2.csv:\n${summary}`,
      );
    }

    expect(actual).toHaveLength(expected.length);
  });
});
