import { describe, expect, it } from "vitest";
import { auditOrder } from "../../src/audit.js";
import type { AuditRule, OrderRow } from "../../src/types.js";

const RULES: readonly AuditRule[] = [
  {
    jenis: "tarif_administrasi_persen",
    kunci: "semua",
    nilai: "8",
    berlakuMulai: "2026-10-25",
  },
  {
    jenis: "tarif_diskon_persen",
    kunci: "sku_terdaftar",
    nilai: "4",
    berlakuMulai: "2026-11-05",
  },
  {
    jenis: "biaya_proses_rupiah",
    kunci: "per_pesanan",
    nilai: "1250",
    berlakuMulai: "2026-10-25",
  },
  {
    jenis: "sku_terdaftar_diskon",
    kunci: "BJU-01",
    nilai: "ya",
    berlakuMulai: "2026-11-05",
  },
];

const BASE_ORDER: OrderRow = {
  noPesanan: "ORD-001",
  sku: "BJU-01",
  jumlah: 1,
  tanggalPesanan: "2026-11-05",
  tanggalDanaDilepaskan: "2026-11-12",
  hargaProduk: 100000,
  pengembalianDana: 0,
  biayaAdministrasi: -4000,
  biayaProsesPesanan: -1250,
  biayaProgram: 0,
  totalPenghasilan: 94750,
};

describe("auditOrder edge cases", () => {
  it("never returns sesuai when matching rules are missing", () => {
    const results = auditOrder(BASE_ORDER, []);
    const admin = results.find((r) => r.pemeriksaan === "administrasi");
    const proses = results.find((r) => r.pemeriksaan === "proses_pesanan");

    expect(admin?.status).toBe("tidak_dapat_dipastikan");
    expect(admin?.alasan).toBe("tidak_ada_aturan");
    expect(admin?.seharusnya).toBeNull();
    expect(admin?.selisih).toBeNull();

    expect(proses?.status).toBe("tidak_dapat_dipastikan");
    expect(proses?.alasan).toBe("tidak_ada_aturan");
  });

  it("marks administrasi as tidak_dapat_dipastikan when required date is missing", () => {
    const brokenOrder: OrderRow = { ...BASE_ORDER, tanggalPesanan: "" };
    const results = auditOrder(brokenOrder, RULES);
    const admin = results.find((r) => r.pemeriksaan === "administrasi");

    expect(admin?.status).toBe("tidak_dapat_dipastikan");
    expect(admin?.alasan).toBe("data_tidak_lengkap");
  });

  it("detects unapplied discount vs overly high rate", () => {
    const missedDiscount: OrderRow = {
      ...BASE_ORDER,
      biayaAdministrasi: -8000,
      totalPenghasilan: 90750,
    };
    const [adminMissed] = auditOrder(missedDiscount, RULES);
    expect(adminMissed?.status).toBe("selisih");
    expect(adminMissed?.alasan).toBe("diskon_tidak_diterapkan");
    expect(adminMissed?.selisih).toBe(4000);

    const overcharged: OrderRow = {
      ...BASE_ORDER,
      sku: "AKS-01",
      biayaAdministrasi: -9000,
      totalPenghasilan: 89750,
    };
    const [adminOver] = auditOrder(overcharged, RULES);
    expect(adminOver?.status).toBe("selisih");
    expect(adminOver?.alasan).toBe("tarif_terlalu_tinggi");
    expect(adminOver?.selisih).toBe(1000);
  });

  it("supports switching date reference to settlement date (cair)", () => {
    const preActiveOrder: OrderRow = {
      ...BASE_ORDER,
      tanggalPesanan: "2026-11-01",
      tanggalDanaDilepaskan: "2026-11-08",
      biayaAdministrasi: -4000,
      totalPenghasilan: 94750,
    };

    const [byOrderDate] = auditOrder(preActiveOrder, RULES, { acuanTanggal: "pesanan" });
    expect(byOrderDate?.seharusnya).toBe(8000);

    const [byReleaseDate] = auditOrder(preActiveOrder, RULES, { acuanTanggal: "cair" });
    expect(byReleaseDate?.seharusnya).toBe(4000);
    expect(byReleaseDate?.status).toBe("sesuai");
  });
});
