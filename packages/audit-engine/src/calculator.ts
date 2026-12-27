const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  return !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function isWholeRupiah(value: number): boolean {
  return Number.isSafeInteger(value);
}

// Marketplace income sheets record deductions as negative integers.
export function normalizeFeeAmount(rawAmount: number): number {
  return Math.abs(Math.trunc(rawAmount));
}

// Half-up percentage rounding into whole Rupiah integers.
export function calculatePercentageHalfUp(baseRupiah: number, percent: number): number {
  return Math.floor((baseRupiah * percent + 50) / 100);
}

export function parseNumericRuleValue(rawValue: string): number | null {
  const trimmed = rawValue.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}
