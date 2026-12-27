import { describe, expect, it } from "vitest";
import { auditOrders } from "../../src/audit.js";
import { loadExpectedAnswers, loadSyntheticShopeeOrders, loadTestRules } from "../helpers/testdata-loader.js";

describe("golden test against docs/kunci_jawaban.csv", () => {
  it("matches all 606 expected audit rows from Income_sintetis_shopee.xlsx and aturan_uji.csv", async () => {
    const [orders, rules, expected] = await Promise.all([
      loadSyntheticShopeeOrders(),
      loadTestRules(),
      loadExpectedAnswers(),
    ]);

    expect(orders).toHaveLength(200);
    expect(expected).toHaveLength(606);

    for (const order of orders) {
      expect("Username (Pembeli)" in order).toBe(false);
      expect("usernamePembeli" in order).toBe(false);
    }

    const actual = auditOrders(orders, rules);
    expect(actual).toHaveLength(expected.length);

    const projectedActual = actual.map((row) => ({
      noPesanan: row.noPesanan,
      pemeriksaan: row.pemeriksaan,
      status: row.status,
      alasan: row.alasan,
      aktual: row.aktual,
      seharusnya: row.seharusnya,
      selisih: row.selisih,
    }));

    expect(projectedActual).toEqual(expected);

    for (const row of actual) {
      if (row.pemeriksaan === "administrasi" || row.pemeriksaan === "proses_pesanan") {
        expect(row.versiAturan).not.toBeNull();
      }
      if (row.status === "tidak_dapat_dipastikan") {
        expect(row.versiAturan).toBeNull();
      }
    }
  });
});
