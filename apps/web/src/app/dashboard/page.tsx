"use client";

import { ArrowRight, FileSpreadsheet, RefreshCw, Store, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { AuditWorkspaceView } from "@/components/AuditWorkspaceView";
import { StatusBadge } from "@/components/StatusBadge";
import { deleteUpload, fetchShopProfile, fetchShopUploads, triggerReAudit } from "@/lib/api-client";
import type { ShopSummary, UploadSummary } from "@/types/api";

export default function DashboardPage() {
  const [shop, setShop] = useState<ShopSummary | null>(null);
  const [skuCount, setSkuCount] = useState(0);
  const [uploads, setUploads] = useState<readonly UploadSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadDashboard = useCallback(async () => {
    setError("");
    const shopRes = await fetchShopProfile();
    if (shopRes.status === 401) {
      setError("Silakan masuk terlebih dahulu untuk mengakses dashboard.");
      setLoading(false);
      return;
    }
    if (!shopRes.ok || !shopRes.data) {
      setError(shopRes.errorMessage ?? "Gagal memuat profil toko.");
      setLoading(false);
      return;
    }

    setShop(shopRes.data.shop);
    setSkuCount(shopRes.data.discountSkus.length);

    if (shopRes.data.shop) {
      const upRes = await fetchShopUploads(shopRes.data.shop.id);
      if (upRes.ok && upRes.data) setUploads(upRes.data.uploads);
    } else {
      setUploads([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function onReAudit(uploadId: string) {
    setBusyId(uploadId);
    setError("");
    setNotice("");
    const res = await triggerReAudit(uploadId);
    setBusyId(null);
    if (!res.ok) {
      setError(res.errorMessage ?? "Gagal memulai audit ulang.");
      return;
    }
    setNotice("Audit ulang masuk antrean. Segarkan dalam beberapa detik untuk melihat hasil terbaru.");
    await loadDashboard();
  }

  async function onDeleteUpload(uploadId: string) {
    setBusyId(uploadId);
    setError("");
    setNotice("");
    const res = await deleteUpload(uploadId);
    setBusyId(null);
    if (!res.ok) {
      setError(res.errorMessage ?? "Gagal menghapus unggahan.");
      return;
    }
    setUploads((prev) => prev.filter((u) => u.id !== uploadId));
    setNotice("Unggahan dan hasil audit terkait telah dihapus.");
  }

  const latestCompletedUpload = uploads.find((u) => u.latestAuditId && u.latestAuditStatus === "completed") ?? uploads.find((u) => u.latestAuditId) ?? null;

  return (
    <AppShell>
      <div className="space-y-6">
        {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
        {notice && <p role="status" aria-live="polite" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-900">{notice}</p>}

        {loading ? (
          <div role="status" className="rounded-2xl border border-[var(--color-border)] bg-white p-6 text-sm text-slate-600">
            Memuat data dashboard...
          </div>
        ) : !shop ? (
          <section className="rounded-2xl border border-[var(--color-border)] bg-white p-6">
            <h1 className="text-xl font-extrabold text-slate-900">Mulai dengan profil toko</h1>
            <p className="mt-2 max-w-xl text-sm text-[var(--color-ink-muted)]">
              Atur platform, kategori, dan daftar SKU diskon 50% terlebih dahulu agar mesin audit dapat memeriksa potongan pesanan Anda.
            </p>
            <Link href="/shop" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--color-brand)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)]">
              <span>Buat profil toko</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        ) : (
          <>
            {latestCompletedUpload?.latestAuditId ? (
              <AuditWorkspaceView auditId={latestCompletedUpload.latestAuditId} fileName={latestCompletedUpload.fileName} />
            ) : (
              <section className="rounded-2xl border border-[var(--color-border)] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Hasil audit</h1>
                    <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                      Toko <strong className="capitalize text-slate-900">{shop.platform}</strong> · kategori {shop.category} · {skuCount} SKU diskon terdaftar.
                    </p>
                  </div>
                  <Link href="/uploads/new" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--color-brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)]">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Unggah laporan</span>
                  </Link>
                </div>
                <p className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-tint)] p-4 text-sm text-slate-700">
                  Belum ada hasil audit yang selesai. Unggah file laporan penghasilan (.xlsx atau .csv) untuk mulai memeriksa potongan per pesanan.
                </p>
              </section>
            )}

            <section id="riwayat" className="rounded-2xl border border-[var(--color-border)] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <Store className="h-4 w-4 text-[var(--color-brand)]" aria-hidden="true" />
                  <h2 className="text-base font-bold text-slate-900">Riwayat unggahan</h2>
                  <span className="text-xs text-[var(--color-ink-muted)]">({shop.platform} · {shop.category} · {skuCount} SKU)</span>
                </div>
                <button type="button" onClick={() => void loadDashboard()} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--color-border)] px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50">
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Segarkan</span>
                </button>
              </div>

              {uploads.length === 0 ? (
                <div className="p-6 text-sm text-slate-600">Belum ada berkas laporan yang diunggah.</div>
              ) : (
                <ul className="divide-y divide-[var(--color-border)]">
                  {uploads.map((upload) => {
                    const isBusy = busyId === upload.id;
                    const uploadedAt = new Date(upload.createdAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
                    return (
                      <li key={upload.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <FileSpreadsheet className="h-4 w-4 shrink-0 text-[var(--color-brand)]" aria-hidden="true" />
                            <span className="truncate text-sm font-semibold text-slate-900">{upload.fileName ?? "Laporan tanpa nama"}</span>
                            <StatusBadge status={upload.status} kind="upload" />
                          </div>
                          <p className="text-xs text-slate-500">Diunggah {uploadedAt}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {upload.status === "needs_mapping" && (
                            <Link href={`/uploads/${upload.id}/mapping`} className="inline-flex min-h-10 items-center rounded-full bg-[var(--color-accent-yellow)] px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-[var(--color-accent-yellow-hover)]">
                              Petakan kolom
                            </Link>
                          )}
                          {upload.latestAuditId && (
                            <Link href={`/audits/${upload.latestAuditId}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--color-brand)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)]">
                              <span>Buka tabel lengkap</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          )}
                          {upload.status === "parsed" && (
                            <button type="button" disabled={isBusy} onClick={() => void onReAudit(upload.id)} className="inline-flex min-h-10 items-center rounded-full border border-[var(--color-border)] bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50">
                              Audit ulang
                            </button>
                          )}
                          <button type="button" disabled={isBusy} onClick={() => void onDeleteUpload(upload.id)} aria-label={`Hapus ${upload.fileName ?? "unggahan"}`} className="inline-flex min-h-10 items-center gap-1 rounded-full border border-red-200 px-3.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-50 disabled:opacity-50">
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
    </AppShell>
  );
}
