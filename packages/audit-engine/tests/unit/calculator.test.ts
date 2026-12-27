import { describe, expect, it } from "vitest";
import { calculatePercentageHalfUp, isValidIsoDate, isWholeRupiah, normalizeFeeAmount } from "../../src/calculator.js";

describe("calculator", () => {
  it("rounds percentages half-up into whole Rupiah integers", () => {
    expect(calculatePercentageHalfUp(85000, 8)).toBe(6800);
    expect(calculatePercentageHalfUp(85000, 4)).toBe(3400);
    expect(calculatePercentageHalfUp(125, 4)).toBe(5);
    expect(calculatePercentageHalfUp(138, 4)).toBe(6); // 5.52 -> 6
    expect(calculatePercentageHalfUp(112, 4)).toBe(4); // 4.48 -> 4
    expect(calculatePercentageHalfUp(50, 1)).toBe(1);  // 0.50 -> 1
  });

  it("normalizes negative marketplace fee values to positive whole Rupiah", () => {
    expect(normalizeFeeAmount(-6800)).toBe(6800);
    expect(normalizeFeeAmount(6800)).toBe(6800);
    expect(normalizeFeeAmount(0)).toBe(0);
  });

  it("validates ISO YYYY-MM-DD dates and whole Rupiah integers", () => {
    expect(isValidIsoDate("2026-10-25")).toBe(true);
    expect(isValidIsoDate("2026-11-05")).toBe(true);
    expect(isValidIsoDate("25-10-2026")).toBe(false);
    expect(isValidIsoDate("")).toBe(false);

    expect(isWholeRupiah(76950)).toBe(true);
    expect(isWholeRupiah(-1250)).toBe(true);
    expect(isWholeRupiah(12.5)).toBe(false);
    expect(isWholeRupiah(Number.NaN)).toBe(false);
  });
});
