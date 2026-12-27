import { describe, expect, it } from "vitest";
import { parseDateCell, parseRupiahCell } from "../../src/parser/value-parser.js";

describe("value-parser", () => {
  it("parses Indonesian dot-thousands and plain integer formats", () => {
    expect(parseRupiahCell("-1.250", false)).toEqual({ ok: true, value: -1250 });
    expect(parseRupiahCell("1.250.000", false)).toEqual({ ok: true, value: 1250000 });
    expect(parseRupiahCell("-1,250", false)).toEqual({ ok: true, value: -1250 });
    expect(parseRupiahCell("85000", false)).toEqual({ ok: true, value: 85000 });
    expect(parseRupiahCell(-6800, false)).toEqual({ ok: true, value: -6800 });
  });

  it("never treats empty or non-numeric fee cells as 0", () => {
    expect(parseRupiahCell("", false)).toEqual({ ok: false, code: "INVALID_FEE_VALUE" });
    expect(parseRupiahCell("   ", false)).toEqual({ ok: false, code: "INVALID_FEE_VALUE" });
    expect(parseRupiahCell(null, false)).toEqual({ ok: false, code: "INVALID_FEE_VALUE" });
    expect(parseRupiahCell("abc", false)).toEqual({ ok: false, code: "INVALID_FEE_VALUE" });
    expect(parseRupiahCell("-", false)).toEqual({ ok: false, code: "INVALID_FEE_VALUE" });
  });

  it("rejects ambiguous number formats", () => {
    expect(parseRupiahCell("-1.25", false)).toEqual({ ok: false, code: "AMBIGUOUS_NUMBER" });
    expect(parseRupiahCell("1,25", false)).toEqual({ ok: false, code: "AMBIGUOUS_NUMBER" });
    expect(parseRupiahCell("1.250,50", false)).toEqual({ ok: false, code: "AMBIGUOUS_NUMBER" });
    expect(parseRupiahCell("1,250.50", false)).toEqual({ ok: false, code: "AMBIGUOUS_NUMBER" });
    expect(parseRupiahCell(12.5, false)).toEqual({ ok: false, code: "AMBIGUOUS_NUMBER" });
  });

  it("parses text dates and Excel Date objects consistently without timezone shift", () => {
    expect(parseDateCell("2026-10-25")).toBe("2026-10-25");
    expect(parseDateCell("2026-10-25 23:59:59")).toBe("2026-10-25");
    expect(parseDateCell("25/10/2026")).toBe("2026-10-25");
    expect(parseDateCell(new Date(Date.UTC(2026, 9, 25, 0, 0, 0)))).toBe("2026-10-25");
    expect(parseDateCell(46320)).toBe("2026-10-25");
    expect(parseDateCell("2026-02-30")).toBeNull();
    expect(parseDateCell("bukan-tanggal")).toBeNull();
  });
});
