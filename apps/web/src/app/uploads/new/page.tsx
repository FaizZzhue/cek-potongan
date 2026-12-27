"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

export default function NewUploadPage() {
  const [shopId, setShopId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/v1/shops").then(async (res) => {
      if (!res.ok) return;
      const data = (await res.json()) as { shop: { id: string } | null };
      if (data.shop?.id) setShopId(data.shop.id);
    });
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!shopId || !file) return;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/v1/shops/${shopId}/uploads`, { method: "POST", body: formData });
      const data = (await res.json()) as { uploadId?: string; error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Unggahan gagal.");
        return;
      }
      setSuccess(`Laporan diterima (${data.uploadId}). Parsing dan audit pertama berjalan otomatis.`);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-xl rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">Unggah Laporan Penghasilan</h1>
      <p className="mt-2 text-sm text-slate-700">Format .xlsx atau .csv, maksimal 10 MB. Data pribadi pembeli dibuang otomatis sebelum disimpan.</p>
      {!shopId ? (
        <div className="mt-4 space-y-3 rounded border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p>Lengkapi profil toko terlebih dahulu sebelum mengunggah laporan.</p>
          <Link href="/shop" className="inline-flex min-h-11 items-center rounded bg-teal-700 px-4 font-medium text-white">Buka Profil Toko</Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-5 space-y-4" aria-busy={loading}>
          {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
          {success && <p role="status" aria-live="polite" className="rounded border border-teal-300 bg-teal-50 p-3 text-sm text-teal-900">{success}</p>}
          <div>
            <label htmlFor="report-file" className="block text-sm font-medium text-slate-800">Pilih File Laporan</label>
            <input id="report-file" type="file" accept=".xlsx,.csv" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-sm text-slate-900" />
          </div>
          <button type="submit" disabled={loading || !file} className="min-h-11 rounded bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">
            {loading ? "Mengunggah..." : "Unggah Laporan"}
          </button>
        </form>
      )}
    </section>
  );
}
