"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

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

interface MappingMetadata {
  readonly fileName: string;
  readonly missingFields: string[];
  readonly detectedHeaders: string[];
  readonly suggestedMapping: Record<string, string>;
}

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
    fetch(`/api/v1/uploads/${uploadId}/mapping`)
      .then(async (res) => {
        const data = (await res.json()) as MappingMetadata & { error?: { message?: string } };
        if (!res.ok) {
          setError(data.error?.message ?? "Gagal memuat informasi pemetaan kolom.");
          return;
        }
        setMeta(data);
        setMapping(data.suggestedMapping ?? {});
      })
      .catch(() => setError("Gagal terhubung ke server."))
      .finally(() => setLoading(false));
  }, [uploadId]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const cleaned = Object.fromEntries(Object.entries(mapping).filter(([, v]) => v.trim() !== ""));
      const res = await fetch(`/api/v1/uploads/${uploadId}/mapping`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format: "custom", saveForReuse, mapping: cleaned }),
      });
      const data = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Gagal menyimpan pemetaan kolom.");
        return;
      }
      setSuccess("Pemetaan tersimpan. Laporan sedang diproses ulang dan audit pertama akan berjalan otomatis.");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">Konfirmasi Pemetaan Kolom</h1>
      {loading && <p role="status" className="mt-4 text-sm text-slate-700">Memuat daftar kolom header...</p>}
      {error && (
        <div role="alert" className="mt-4 space-y-3 rounded border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <p>{error}</p>
          <Link href="/uploads/new" className="inline-flex min-h-11 items-center rounded bg-teal-700 px-4 font-medium text-white">Unggah Ulang Laporan</Link>
        </div>
      )}
      {success && <p role="status" aria-live="polite" className="mt-4 rounded border border-teal-300 bg-teal-50 p-4 text-sm text-teal-900">{success}</p>}
      {meta && !success && (
        <form onSubmit={onSubmit} className="mt-5 space-y-4" aria-busy={submitting}>
          <p className="text-sm text-slate-700">File: <span className="font-medium text-slate-900">{meta.fileName}</span>. Kolom data pribadi pembeli disembunyikan dan dibuang otomatis.</p>
          {REQUIRED_KEYS.map((field) => (
            <div key={field}>
              <label htmlFor={`map-${field}`} className="block text-sm font-medium text-slate-800">{FIELD_LABELS[field] ?? field}</label>
              <select
                id={`map-${field}`}
                required
                value={mapping[field] ?? ""}
                onChange={(e) => setMapping((prev) => ({ ...prev, [field]: e.target.value }))}
                className="mt-1 min-h-11 w-full rounded border border-slate-300 bg-white px-3 text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700"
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
            <button type="submit" disabled={submitting} className="min-h-11 rounded bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">
              {submitting ? "Menyimpan..." : "Simpan & Jalankan Audit"}
            </button>
            <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded border border-slate-300 px-4 text-sm font-medium text-slate-900 hover:bg-slate-50">Kembali</Link>
          </div>
        </form>
      )}
    </section>
  );
}
