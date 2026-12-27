"use client";

import { ArrowRight, FileSpreadsheet, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { formatFileSize } from "@/components/audit-formatters";

const MAX_BYTES = 10 * 1024 * 1024;

export default function NewUploadPage() {
  const [shopId, setShopId] = useState<string | null>(null);
  const [checkingShop, setCheckingShop] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/v1/shops", { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { shop: { id: string } | null };
        if (data.shop?.id) setShopId(data.shop.id);
      })
      .finally(() => setCheckingShop(false));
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
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/v1/shops/${shopId}/uploads`, { method: "POST", body: formData, credentials: "include" });
      const data = (await res.json()) as { uploadId?: string; error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Unggahan gagal.");
        return;
      }
      setSuccess(`Laporan "${file.name}" diterima (${data.uploadId}). Worker sedang memproses parse dan audit pertama secara otomatis.`);
      setFile(null);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-xl rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold tracking-tight text-slate-900">Unggah Laporan Penghasilan</h1>
      <p className="mt-1.5 text-sm text-slate-600">
        Format <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">.xlsx</code> atau <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">.csv</code>, maksimal 10 MB. Kolom data pribadi pembeli dibuang otomatis sebelum disimpan.
      </p>

      {checkingShop ? (
        <p role="status" className="mt-5 text-sm text-slate-600">Memeriksa profil toko...</p>
      ) : !shopId ? (
        <div className="mt-5 space-y-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p>Lengkapi profil toko terlebih dahulu sebelum mengunggah laporan.</p>
          <Link href="/shop" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-teal-700 px-4 font-medium text-white transition-colors hover:bg-teal-800">
            <span>Buka Profil Toko</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-5 space-y-4" aria-busy={loading}>
          {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
          {success && (
            <div role="status" aria-live="polite" className="space-y-3 rounded-md border border-teal-300 bg-teal-50 p-4 text-sm text-teal-950">
              <p>{success}</p>
              <Link href="/dashboard" className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal-700 px-3 text-xs font-medium text-white transition-colors hover:bg-teal-800">
                <span>Buka Dashboard &amp; Lihat Hasil</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}

          <div>
            <label htmlFor="report-file" className="block text-sm font-medium text-slate-800">Pilih File Laporan</label>
            <label htmlFor="report-file" className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center transition-colors hover:border-teal-600 hover:bg-slate-100/70">
              {file ? (
                <>
                  <FileSpreadsheet className="h-7 w-7 text-teal-700" aria-hidden="true" />
                  <span className="mt-2 text-sm font-medium text-slate-900">{file.name}</span>
                  <span className="mt-0.5 text-xs text-slate-600">{formatFileSize(file.size)} · Klik untuk mengganti file</span>
                </>
              ) : (
                <>
                  <Upload className="h-7 w-7 text-slate-500" aria-hidden="true" />
                  <span className="mt-2 text-sm font-medium text-slate-800">Klik untuk memilih file .xlsx atau .csv</span>
                  <span className="mt-0.5 text-xs text-slate-500">Maksimal 10 MB · File sementara dihapus otomatis setelah selesai</span>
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
            <button type="submit" disabled={loading || !file} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-teal-700 px-5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? "Mengunggah..." : "Unggah Laporan"}</span>
            </button>
            <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50">
              Kembali ke Dashboard
            </Link>
          </div>
        </form>
      )}
    </section>
  );
}
