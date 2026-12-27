const PLAIN_INT_PATTERN = /^[+-]?\d+$/;
const DOT_THOUSANDS_PATTERN = /^[+-]?\d{1,3}(\.\d{3})+$/;
const COMMA_THOUSANDS_PATTERN = /^[+-]?\d{1,3}(,\d{3})+$/;
const HAS_DIGIT_PATTERN = /\d/;
const ISO_DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/;
const DMY_DATE_PREFIX = /^(\d{2})[/-](\d{2})[/-](\d{4})(?:\s.*)?$/;

export type RupiahParseResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly code: "INVALID_FEE_VALUE" | "AMBIGUOUS_NUMBER" };

export function parseRupiahCell(raw: unknown, allowEmptyAsZero: boolean): RupiahParseResult {
  if (raw === null || raw === undefined) {
    return allowEmptyAsZero ? { ok: true, value: 0 } : { ok: false, code: "INVALID_FEE_VALUE" };
  }

  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return { ok: false, code: "INVALID_FEE_VALUE" };
    if (!Number.isSafeInteger(raw)) return { ok: false, code: "AMBIGUOUS_NUMBER" };
    return { ok: true, value: raw };
  }

  if (typeof raw !== "string") return { ok: false, code: "INVALID_FEE_VALUE" };

  const trimmed = raw.trim();
  if (trimmed === "") {
    return allowEmptyAsZero ? { ok: true, value: 0 } : { ok: false, code: "INVALID_FEE_VALUE" };
  }

  if (PLAIN_INT_PATTERN.test(trimmed)) {
    return { ok: true, value: Number.parseInt(trimmed, 10) };
  }
  if (DOT_THOUSANDS_PATTERN.test(trimmed)) {
    return { ok: true, value: Number.parseInt(trimmed.replace(/\./g, ""), 10) };
  }
  if (COMMA_THOUSANDS_PATTERN.test(trimmed)) {
    return { ok: true, value: Number.parseInt(trimmed.replace(/,/g, ""), 10) };
  }

  if (HAS_DIGIT_PATTERN.test(trimmed) && /[.,]/.test(trimmed)) {
    return { ok: false, code: "AMBIGUOUS_NUMBER" };
  }
  return { ok: false, code: "INVALID_FEE_VALUE" };
}

function formatUtcDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) {
    return null;
  }
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

export function parseDateCell(raw: unknown): string | null {
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    // Use UTC parts so Excel date cells never shift across local timezones.
    return formatUtcDate(raw.getUTCFullYear(), raw.getUTCMonth() + 1, raw.getUTCDate());
  }

  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    const utcMs = Date.UTC(1899, 11, 30) + Math.trunc(raw) * 86_400_000;
    const date = new Date(utcMs);
    return formatUtcDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  }

  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();

  const isoMatch = ISO_DATE_PREFIX.exec(trimmed);
  if (isoMatch) {
    return formatUtcDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  const dmyMatch = DMY_DATE_PREFIX.exec(trimmed);
  if (dmyMatch) {
    return formatUtcDate(Number(dmyMatch[3]), Number(dmyMatch[2]), Number(dmyMatch[1]));
  }

  return null;
}

export function cellToTrimmedString(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "string") return raw.trim();
  if (typeof raw === "number" && Number.isFinite(raw)) return String(raw);
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return parseDateCell(raw) ?? "";
  }
  return "";
}
