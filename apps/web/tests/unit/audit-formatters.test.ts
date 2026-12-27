import { describe, expect, it } from "vitest";
import { formatAuditStatusLabel, formatCheckTypeLabel, formatFileSize, formatRupiah, formatSignedRupiah, formatUploadStatusLabel } from "../../src/components/audit-formatters.js";

describe("UI audit formatters", () => {
  it("maps technical check types and statuses to clear Indonesian labels", () => {
    expect(formatCheckTypeLabel("administrasi")).toBe("Biaya Administrasi");
    expect(formatCheckTypeLabel("layanan_program")).toBe("Biaya Layanan / Diskon 50%");
    expect(formatAuditStatusLabel("tidak_dapat_dipastikan")).toBe("Tidak Dapat Dipastikan");
    expect(formatUploadStatusLabel("needs_mapping")).toBe("Perlu Pemetaan Kolom");
  });

  it("formats rupiah, signed diffs, and file sizes cleanly", () => {
    expect(formatRupiah(1250)).toBe("Rp1.250");
    expect(formatRupiah(-1250)).toBe("-Rp1.250");
    expect(formatRupiah(null)).toBe("-");
    expect(formatSignedRupiah(500)).toBe("+Rp500");
    expect(formatSignedRupiah(-500)).toBe("-Rp500");
    expect(formatSignedRupiah(0)).toBe("Rp0");
    expect(formatFileSize(1536)).toBe("1.5 KB");
  });
});
