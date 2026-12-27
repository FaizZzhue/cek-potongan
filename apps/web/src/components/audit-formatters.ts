const CHECK_TYPE_LABELS: Readonly<Record<string, string>> = {
  administrasi: "Biaya Administrasi",
  layanan_program: "Biaya Layanan / Diskon 50%",
  proses_pesanan: "Biaya Proses Pesanan",
  total: "Total Penghasilan",
};

const AUDIT_STATUS_LABELS: Readonly<Record<string, string>> = {
  sesuai: "Sesuai",
  selisih: "Selisih",
  tidak_dapat_dipastikan: "Tidak Dapat Dipastikan",
};

const UPLOAD_STATUS_LABELS: Readonly<Record<string, string>> = {
  uploaded: "Antre Diproses",
  needs_mapping: "Perlu Pemetaan Kolom",
  parsed: "Selesai Diproses",
  failed: "Gagal",
};

export function formatCheckTypeLabel(checkType: string): string {
  return CHECK_TYPE_LABELS[checkType] ?? checkType;
}

export function formatAuditStatusLabel(status: string): string {
  return AUDIT_STATUS_LABELS[status] ?? status;
}

export function formatUploadStatusLabel(status: string): string {
  return UPLOAD_STATUS_LABELS[status] ?? status;
}

export function formatRupiah(amount: number | null): string {
  if (amount === null) return "-";
  const absFormatted = Math.abs(amount).toLocaleString("id-ID");
  return amount < 0 ? `-Rp${absFormatted}` : `Rp${absFormatted}`;
}

export function formatSignedRupiah(diff: number | null): string {
  if (diff === null) return "-";
  if (diff === 0) return "Rp0";
  const absFormatted = Math.abs(diff).toLocaleString("id-ID");
  return diff > 0 ? `+Rp${absFormatted}` : `-Rp${absFormatted}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
