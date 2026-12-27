import { describe, expect, it } from "vitest";
import { formatRuleVersion, isSkuEligibleForDiscount, selectActiveRule } from "../../src/rule-selector.js";
import type { AuditRule } from "../../src/types.js";

const SAMPLE_RULES: readonly AuditRule[] = [
  {
    jenis: "tarif_administrasi_persen",
    kunci: "semua",
    nilai: "8",
    berlakuMulai: "2026-10-25",
    berlakuSampai: "2026-11-30",
    versi: "v1",
  },
  {
    jenis: "tarif_administrasi_persen",
    kunci: "semua",
    nilai: "9",
    berlakuMulai: "2026-12-01",
    versi: "v2",
  },
  {
    jenis: "sku_terdaftar_diskon",
    kunci: "BJU-01",
    nilai: "ya",
    berlakuMulai: "2026-11-05",
  },
];

describe("rule-selector", () => {
  it("returns null before effective date and selects latest active rule on or after", () => {
    expect(
      selectActiveRule(SAMPLE_RULES, "tarif_administrasi_persen", "semua", "2026-10-24"),
    ).toBeNull();

    const octRule = selectActiveRule(
      SAMPLE_RULES,
      "tarif_administrasi_persen",
      "semua",
      "2026-10-25",
    );
    expect(octRule?.nilai).toBe("8");
    expect(octRule && formatRuleVersion(octRule)).toBe("v1");

    const decRule = selectActiveRule(
      SAMPLE_RULES,
      "tarif_administrasi_persen",
      "semua",
      "2026-12-01",
    );
    expect(decRule?.nilai).toBe("9");
    expect(decRule && formatRuleVersion(decRule)).toBe("v2");
  });

  it("checks SKU discount eligibility strictly from berlakuMulai onwards", () => {
    expect(isSkuEligibleForDiscount(SAMPLE_RULES, "BJU-01", "2026-11-04")).toBe(false);
    expect(isSkuEligibleForDiscount(SAMPLE_RULES, "BJU-01", "2026-11-05")).toBe(true);
    expect(isSkuEligibleForDiscount(SAMPLE_RULES, "AKS-01", "2026-11-10")).toBe(false);
  });

  it("generates deterministic fallback version string when versi is omitted", () => {
    const rule = SAMPLE_RULES[2];
    expect(rule).toBeDefined();
    expect(formatRuleVersion(rule!)).toBe("sku_terdaftar_diskon:BJU-01@2026-11-05");
  });
});
