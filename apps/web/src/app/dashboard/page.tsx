"use client";

import { ArrowRight, FileSpreadsheet, RefreshCw, Store, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";

interface ShopInfo {
  readonly id: string;
  readonly platform: string;
  readonly category: string;
}

interface UploadSummary {
  readonly id: string;
  readonly fileName: string | null;
  readonly status: string;
  readonly createdAt: string;
  readonly latestAuditId: string | null;
  readonly latestAuditStatus: string | null;
}

export default function DashboardPage() {
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [skuCount, setSkuCount] = useState(0);
  const [uploads, setUploads] = useState<UploadSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadDashboard = useCallback(async () => {
    setError("");
    try {
      const shopRes = await fetch("/api/v1/shops", { credentials: "include" });
      if (shopRes.status === 401) {
        setError("Silakan masuk terlebih dahulu untuk mengakses dashboard.");
        return;
      }
      if (!shopRes.ok) {
        setError("Gagal memuat profil toko.");
        return;
      }
      const shopJson = (await shopRes.json()) as { shop: ShopInfo | null; discountSkus: unknown[] };
      setShop(shopJson.shop);
      setSkuCount(shopJson.discountSkus?.length ?? 0);

      if (shopJson.shop) {
        const upRes = await fetch(`/api/v1/shops/${shopJson.shop.id}/uploads`, { credentials: "include" });
        if (upRes.ok) {
          const upJson = (await upRes.json()) as { uploads: UploadSummary[] };
          setUploads(upJson.uploads ?? []);
        }
      } else {
        setUploads([]);
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function onReAudit(uploadId: string) {
    setBusyId(uploadId);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/v1/uploads/${uploadId}/audits`, { method: "POST", credentials: "include" });
      const data = (await res.json()) as { auditId?: string; error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Gagal memulai audit ulang.");
        return;
      }
      setNotice("Audit ulang masuk antrean. Segarkan dalam beberapa detik untuk melihat hasil terbaru.");
      await loadDashboard();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setBusyId(null);
    }
  }

  async function onDeleteUpload(uploadId: string) {
    setBusyId(uploadId);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/v1/uploads/${uploadId}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: { message?: string } };
        setError(data.error?.message ?? "Gagal menghapus unggahan.");
        return;
      }
      setUploads((prev) => prev.filter((u) => u.id !== uploadId));
      setNotice("Unggahan dan hasil audit terkait telah dihapus.");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard Penjual</h1>
          <p className="mt-1 text-sm text-slate-600">Kelola profil toko, unggahan laporan penghasilan, dan hasil pemeriksaan potongan.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/uploads/new" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-medium text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Unggah Laporan</span>
          </Link>
          <Link href="/shop" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
            <Store className="h-4 w-4" aria-hidden="true" />
            <span>Profil Toko</span>
          </Link>
        </div>
      </div>

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
      {notice && <p role="status" aria-live="polite" className="rounded-md border border-teal-300 bg-teal-50 p-3 text-sm text-teal-900">{notice}</p>}

      {loading ? (
        <div role="status" className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Memuat data dashboard...
        </div>
      ) : !shop ? (
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">Mulai dengan Profil Toko</h2>
          <p className="mt-1 text-sm text-slate-600">
            Atur platform, kategori, dan SKU diskon 50% terlebih dahulu agar mesin audit dapat mencocokkan tarif secara akurat.
          </p>
          <Link href="/shop" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-medium text-white transition-colors hover:bg-teal-800">
            <span>Buat Profil Toko</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <>
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-teal-700">
                <Store className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold capitalize text-slate-900">{shop.platform} · Kategori {shop.category}</p>
                <p className="text-xs text-slate-600">{skuCount} SKU diskon 50% terdaftar</p>
              </div>
            </div>
            <Link href="/shop" className="text-sm font-medium text-teal-700 underline-offset-4 hover:underline">
              Ubah Profil &amp; SKU
            </Link>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Riwayat Unggahan Laporan</h2>
              <button type="button" onClick={() => void loadDashboard()} className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50">
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Segarkan</span>
              </button>
            </div>

            {uploads.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                Belum ada laporan yang diunggah. Klik <strong>Unggah Laporan</strong> untuk memulai audit pertama Anda.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {uploads.map((item) => {
                  const isBusy = busyId === item.id;
                  const uploadedAt = new Date(item.createdAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
                  return (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <FileSpreadsheet className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                          <span className="truncate text-sm font-medium text-slate-900">{item.fileName ?? "Laporan tanpa nama"}</span>
                          <StatusBadge status={item.status} kind="upload" />
                        </div>
                        <p className="text-xs text-slate-500">Diunggah {uploadedAt}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {item.status === "needs_mapping" && (
                          <Link href={`/uploads/${item.id}/mapping`} className="inline-flex min-h-10 items-center rounded-md bg-amber-600 px-3 text-xs font-medium text-white transition-colors hover:bg-amber-700">
                            Petakan Kolom
                          </Link>
                        )}
                        {item.latestAuditId && (
                          <Link href={`/audits/${item.latestAuditId}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal-700 px-3 text-xs font-medium text-white transition-colors hover:bg-teal-800">
                            <span>Lihat Hasil Audit</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}
                        {item.status === "parsed" && (
                          <button type="button" disabled={isBusy} onClick={() => void onReAudit(item.id)} className="inline-flex min-h-10 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50">
                            Audit Ulang
                          </button>
                        )}
                        <button type="button" disabled={isBusy} onClick={() => void onDeleteUpload(item.id)} aria-label={`Hapus ${item.fileName ?? "unggahan"}`} className="inline-flex min-h-10 items-center gap-1 rounded-md border border-red-200 px-3 text-xs font-medium text-red-800 transition-colors hover:bg-red-50 disabled:opacity-50">
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
