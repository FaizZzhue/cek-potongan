import { calculatePercentageHalfUp, isValidIsoDate, isWholeRupiah, normalizeFeeAmount, parseNumericRuleValue } from "./calculator.js";
import { formatRuleVersion, isSkuEligibleForDiscount, selectActiveRule } from "./rule-selector.js";
import type { AuditCheckResult, AuditRule, CheckType, OrderRow } from "./types.js";

function makeUncertainResult(noPesanan: string, pemeriksaan: CheckType, aktual: number, alasan: string): AuditCheckResult {
  return { noPesanan, pemeriksaan, status: "tidak_dapat_dipastikan", alasan, aktual, seharusnya: null, selisih: null, versiAturan: null };
}

function resolveAdminMismatchReason(aktual: number, seharusnya: number, isDiscountEligible: boolean, normalExpected: number | null): string {
  if (isDiscountEligible && normalExpected !== null && aktual === normalExpected) return "diskon_tidak_diterapkan";
  return aktual > seharusnya ? "tarif_terlalu_tinggi" : "tarif_terlalu_rendah";
}

export function checkAdministrasi(order: OrderRow, rules: readonly AuditRule[], tanggal: string): AuditCheckResult {
  const aktual = normalizeFeeAmount(order.biayaAdministrasi);
  if (!isValidIsoDate(tanggal) || !isWholeRupiah(order.hargaProduk)) {
    return makeUncertainResult(order.noPesanan, "administrasi", aktual, "data_tidak_lengkap");
  }

  const normalRule = selectActiveRule(rules, "tarif_administrasi_persen", "semua", tanggal);
  const skuEligible = isSkuEligibleForDiscount(rules, order.sku, tanggal);
  const discountRule = skuEligible ? selectActiveRule(rules, "tarif_diskon_persen", "sku_terdaftar", tanggal) : null;

  const activeRule = discountRule ?? normalRule;
  const activeRate = activeRule ? parseNumericRuleValue(activeRule.nilai) : null;
  if (!activeRule || activeRate === null) {
    return makeUncertainResult(order.noPesanan, "administrasi", aktual, "tidak_ada_aturan");
  }

  const seharusnya = calculatePercentageHalfUp(order.hargaProduk, activeRate);
  const selisih = aktual - seharusnya;
  const versiAturan = formatRuleVersion(activeRule);
  if (selisih === 0) {
    return { noPesanan: order.noPesanan, pemeriksaan: "administrasi", status: "sesuai", alasan: "", aktual, seharusnya, selisih: 0, versiAturan };
  }

  const normalRate = normalRule ? parseNumericRuleValue(normalRule.nilai) : null;
  const normalExpected = normalRate !== null ? calculatePercentageHalfUp(order.hargaProduk, normalRate) : null;
  const alasan = resolveAdminMismatchReason(aktual, seharusnya, discountRule !== null, normalExpected);
  return { noPesanan: order.noPesanan, pemeriksaan: "administrasi", status: "selisih", alasan, aktual, seharusnya, selisih, versiAturan };
}

export function checkProsesPesanan(order: OrderRow, rules: readonly AuditRule[], tanggal: string): AuditCheckResult {
  const aktual = normalizeFeeAmount(order.biayaProsesPesanan);
  if (!isValidIsoDate(tanggal)) {
    return makeUncertainResult(order.noPesanan, "proses_pesanan", aktual, "data_tidak_lengkap");
  }

  const rule = selectActiveRule(rules, "biaya_proses_rupiah", "per_pesanan", tanggal);
  const expected = rule ? parseNumericRuleValue(rule.nilai) : null;
  if (!rule || expected === null || !isWholeRupiah(expected)) {
    return makeUncertainResult(order.noPesanan, "proses_pesanan", aktual, "tidak_ada_aturan");
  }

  const selisih = aktual - expected;
  const versiAturan = formatRuleVersion(rule);
  if (selisih === 0) {
    return { noPesanan: order.noPesanan, pemeriksaan: "proses_pesanan", status: "sesuai", alasan: "", aktual, seharusnya: expected, selisih: 0, versiAturan };
  }

  const alasan = expected > 0 && aktual === expected * 2 ? "biaya_proses_ganda" : "biaya_proses_tidak_sesuai";
  return { noPesanan: order.noPesanan, pemeriksaan: "proses_pesanan", status: "selisih", alasan, aktual, seharusnya: expected, selisih, versiAturan };
}

export function checkTotal(order: OrderRow): AuditCheckResult {
  const aktual = order.totalPenghasilan;
  const knownFieldsValid =
    isWholeRupiah(order.hargaProduk) &&
    isWholeRupiah(order.pengembalianDana) &&
    isWholeRupiah(order.biayaAdministrasi) &&
    isWholeRupiah(order.biayaProsesPesanan) &&
    isWholeRupiah(order.biayaProgram) &&
    isWholeRupiah(aktual);

  if (!knownFieldsValid) {
    return makeUncertainResult(order.noPesanan, "total", aktual, "data_tidak_lengkap");
  }

  const unknownFees = order.biayaTakDikenal ?? [];
  const hasUnknownFees = unknownFees.length > 0;
  let unknownSignedSum = 0;
  for (const fee of unknownFees) {
    if (fee.nilai === null || !isWholeRupiah(fee.nilai)) {
      return makeUncertainResult(order.noPesanan, "total", aktual, "kolom_biaya_tidak_dikenal");
    }
    unknownSignedSum += fee.nilai;
  }

  const seharusnya =
    order.hargaProduk -
    normalizeFeeAmount(order.pengembalianDana) -
    normalizeFeeAmount(order.biayaAdministrasi) -
    normalizeFeeAmount(order.biayaProsesPesanan) -
    normalizeFeeAmount(order.biayaProgram) +
    unknownSignedSum;
  const selisih = aktual - seharusnya;

  if (selisih === 0) {
    return { noPesanan: order.noPesanan, pemeriksaan: "total", status: "sesuai", alasan: "", aktual, seharusnya, selisih: 0, versiAturan: null };
  }
  if (hasUnknownFees) {
    return makeUncertainResult(order.noPesanan, "total", aktual, "kolom_biaya_tidak_dikenal");
  }
  return { noPesanan: order.noPesanan, pemeriksaan: "total", status: "selisih", alasan: "total_tidak_cocok_komponen", aktual, seharusnya, selisih, versiAturan: null };
}

export function checkLayananProgram(order: OrderRow, rules: readonly AuditRule[], tanggal: string): AuditCheckResult | null {
  const aktual = normalizeFeeAmount(order.biayaProgram);
  if (aktual === 0) return null;

  const rule = selectActiveRule(rules, "biaya_layanan_program_rupiah", "per_pesanan", tanggal);
  const expected = rule ? parseNumericRuleValue(rule.nilai) : null;
  if (!rule || expected === null || !isWholeRupiah(expected)) {
    return makeUncertainResult(order.noPesanan, "layanan_program", aktual, "tidak_ada_aturan");
  }

  const selisih = aktual - expected;
  return {
    noPesanan: order.noPesanan,
    pemeriksaan: "layanan_program",
    status: selisih === 0 ? "sesuai" : "selisih",
    alasan: selisih === 0 ? "" : "layanan_program_tidak_sesuai",
    aktual,
    seharusnya: expected,
    selisih,
    versiAturan: formatRuleVersion(rule),
  };
}
