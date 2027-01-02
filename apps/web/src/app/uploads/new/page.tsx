"use client";

import { ArrowRight, FileSpreadsheet, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { formatFileSize } from "@/components/audit-formatters";
import { fetchShopProfile, uploadReportFile } from "@/lib/api-client";

const MAX_BYTES = 10 * 1024 * 1024;

export default function NewUploadPage() {
  const [shopId, setShopId] = useState<string | null>(null);
  const [checkingShop, setCheckingShop] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    void fetchShopProfile()
      .then((res) => { if (active && res.ok && res.data?.shop?.id) setShopId(res.data.shop.id); })
      .finally(() => { if (active) setCheckingShop(false); });
    return () => { active = false; };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!shopId || !file) return;
    if (file.size > MAX_BYTES) {
      setError("Ukuran file melebihi batas maksimal 10 MB.");
      return;
    }
    setLoading(true);
    setError("");
    setSuccess("");
    const res = await uploadReportFile(shopId, file);
    setLoading(false);
    if (!res.ok) {
      setError(res.errorMessage ?? "Unggahan gagal.");
      return;
    }
    setSuccess(`Laporan "${file.name}" diterima (${res.data?.uploadId ?? ""}). Worker sedang memproses parse dan audit pertama secara otomatis.`);
    setFile(null);
  }

  return (
    <AppShell>
      <section className="max-w-xl rounded-2xl border border-[var(--color-border)] bg-white p-6 sm:p-7">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Unggah laporan penghasilan</h1>
        <p className="mt-1.5 text-sm text-[var(--color-ink-muted)]">
          Format <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">.xlsx</code> atau <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">.csv</code>, maksimal 10 MB. Kolom data pribadi pembeli dibuang otomatis sebelum disimpan.
        </p>

        {checkingShop ? (
          <p role="status" className="mt-5 text-sm text-slate-600">Memeriksa profil toko...</p>
        ) : !shopId ? (
          <div className="mt-5 space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <p>Lengkapi profil toko terlebih dahulu sebelum mengunggah laporan.</p>
            <Link href="/shop" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--color-brand)] px-5 font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)]">
              <span>Buka profil toko</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-5 space-y-4" aria-busy={loading}>
            {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
            {success && (
              <div role="status" aria-live="polite" className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-900">
                <p>{success}</p>
                <Link href="/dashboard" className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--color-brand)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)]">
                  <span>Buka hasil audit</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}

            <div>
              <label htmlFor="report-file" className="block text-sm font-medium text-slate-800">Pilih file laporan</label>
              <label htmlFor="report-file" className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-brand)]/40 bg-[var(--color-surface-tint)] px-4 py-8 text-center transition-colors hover:border-[var(--color-brand)] hover:bg-blue-50">
                {file ? (
                  <>
                    <FileSpreadsheet className="h-7 w-7 text-[var(--color-brand)]" aria-hidden="true" />
                    <span className="mt-2 text-sm font-semibold text-slate-900">{file.name}</span>
                    <span className="mt-0.5 text-xs text-slate-600">{formatFileSize(file.size)} · Klik untuk mengganti file</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-7 w-7 text-[var(--color-brand)]" aria-hidden="true" />
                    <span className="mt-2 text-sm font-semibold text-slate-800">Klik untuk memilih file .xlsx atau .csv</span>
                    <span className="mt-0.5 text-xs text-slate-600">Maksimal 10 MB · File sementara dihapus otomatis setelah selesai</span>
                  </>
                )}
                <input
                  id="report-file"
                  type="file"
                  accept=".xlsx,.csv"
                  required
                  onChange={(e) => { setError(""); setFile(e.target.files?.[0] ?? null); }}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button type="submit" disabled={loading || !file} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--color-brand)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)] disabled:opacity-60">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{loading ? "Mengunggah..." : "Unggah laporan"}</span>
              </button>
              <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded-full border border-[var(--color-border)] px-5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50">
                Kembali
              </Link>
            </div>
          </form>
        )}
      </section>
    </AppShell>
  );
}
