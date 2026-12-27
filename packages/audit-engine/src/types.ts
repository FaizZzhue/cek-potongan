export type AuditStatus = "sesuai" | "selisih" | "tidak_dapat_dipastikan";
export type CheckType = "administrasi" | "proses_pesanan" | "total" | "layanan_program";
export type DateReference = "pesanan" | "cair";

export interface AuditRule {
  readonly jenis: string;
  readonly kunci: string;
  readonly nilai: string;
  readonly berlakuMulai: string;
  readonly berlakuSampai?: string | null;
  readonly versi?: string;
  readonly catatan?: string;
}

export interface UnknownFeeItem {
  readonly nama: string;
  readonly nilai: number | null;
}

// Clean order row after stripping buyer PII; monetary fields are whole Rupiah integers.
export interface OrderRow {
  readonly noPesanan: string;
  readonly sku: string;
  readonly jumlah: number;
  readonly tanggalPesanan: string;
  readonly tanggalDanaDilepaskan?: string;
  readonly hargaProduk: number;
  readonly pengembalianDana: number;
  readonly biayaAdministrasi: number;
  readonly biayaProsesPesanan: number;
  readonly biayaProgram: number;
  readonly totalPenghasilan: number;
  readonly biayaTakDikenal?: readonly UnknownFeeItem[];
}

export interface AuditCheckResult {
  readonly noPesanan: string;
  readonly pemeriksaan: CheckType;
  readonly status: AuditStatus;
  readonly alasan: string;
  readonly aktual: number;
  readonly seharusnya: number | null;
  readonly selisih: number | null;
  readonly versiAturan: string | null;
}

export interface AuditOptions {
  readonly acuanTanggal?: DateReference;
}
