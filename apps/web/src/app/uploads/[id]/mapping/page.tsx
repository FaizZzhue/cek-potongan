"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { fetchUploadMapping, saveUploadMapping } from "@/lib/api-client";
import type { MappingMetadata } from "@/types/api";

const FIELD_LABELS: Readonly<Record<string, string>> = {
  noPesanan: "No. Pesanan*",
  sku: "Kode SKU*",
  tanggalPesanan: "Tanggal Pesanan*",
  hargaProduk: "Harga Produk*",
  biayaAdministrasi: "Biaya Administrasi*",
  biayaProsesPesanan: "Biaya Proses Pesanan*",
  totalPenghasilan: "Total Penghasilan*",
  biayaProgram: "Biaya Program (opsional)",
};

const REQUIRED_KEYS = ["noPesanan", "sku", "tanggalPesanan", "hargaProduk", "biayaAdministrasi", "biayaProsesPesanan", "totalPenghasilan"];

export default function UploadMappingPage() {
  const params = useParams<{ id: string }>();
  const uploadId = params?.id ?? "";
  const [meta, setMeta] = useState<MappingMetadata | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [saveForReuse, setSaveForReuse] = useState(true);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!uploadId) return;
    let active = true;
    void fetchUploadMapping(uploadId)
      .then((res) => {
        if (!active) return;
        if (!res.ok || !res.data) {
          setError(res.errorMessage ?? "Gagal memuat informasi pemetaan kolom.");
          return;
        }
        setMeta(res.data);
        setMapping(res.data.suggestedMapping ?? {});
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [uploadId]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    const cleaned = Object.fromEntries(Object.entries(mapping).filter(([, v]) => v.trim() !== ""));
    const res = await saveUploadMapping(uploadId, { format: "custom", saveForReuse, mapping: cleaned });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.errorMessage ?? "Gagal menyimpan pemetaan kolom.");
      return;
    }
    setSuccess("Pemetaan tersimpan. Laporan sedang diproses ulang dan audit pertama akan berjalan otomatis.");
  }

  return (
    <AppShell>
      <section className="max-w-2xl rounded-2xl border border-[var(--color-border)] bg-white p-6 sm:p-7">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Konfirmasi pemetaan kolom</h1>
        {loading && <p role="status" className="mt-4 text-sm text-slate-600">Memuat daftar kolom header...</p>}
        {error && (
          <div role="alert" className="mt-4 space-y-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
            <p>{error}</p>
            <Link href="/uploads/new" className="inline-flex min-h-11 items-center rounded-full bg-[var(--color-brand)] px-5 font-semibold text-white">Unggah ulang laporan</Link>
          </div>
        )}
        {success && <p role="status" aria-live="polite" className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-900">{success}</p>}
        {meta && !success && (
          <form onSubmit={onSubmit} className="mt-5 space-y-4" aria-busy={submitting}>
            <p className="text-sm text-[var(--color-ink-muted)]">File: <span className="font-semibold text-slate-900">{meta.fileName}</span>. Kolom data pribadi pembeli disembunyikan dan dibuang otomatis.</p>
            {REQUIRED_KEYS.map((field) => (
              <div key={field}>
                <label htmlFor={`map-${field}`} className="block text-sm font-medium text-slate-800">{FIELD_LABELS[field] ?? field}</label>
                <select
                  id={`map-${field}`}
                  required
                  value={mapping[field] ?? ""}
                  onChange={(e) => setMapping((prev) => ({ ...prev, [field]: e.target.value }))}
                  className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-white px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
                >
                  <option value="">-- Pilih kolom header --</option>
                  {meta.detectedHeaders.map((header) => (
                    <option key={header} value={header}>{header}</option>
                  ))}
                </select>
              </div>
            ))}
            <label className="flex min-h-11 items-center gap-2 text-sm text-slate-800">
              <input type="checkbox" checked={saveForReuse} onChange={(e) => setSaveForReuse(e.target.checked)} className="h-4 w-4" />
              Simpan pemetaan ini untuk unggahan berikutnya
            </label>
            <div className="flex flex-wrap gap-3 pt-2">
              <button type="submit" disabled={submitting} className="min-h-11 rounded-full bg-[var(--color-brand)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)] disabled:opacity-60">
                {submitting ? "Menyimpan..." : "Simpan & jalankan audit"}
              </button>
              <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded-full border border-[var(--color-border)] px-5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50">Kembali</Link>
            </div>
          </form>
        )}
      </section>
    </AppShell>
  );
}
