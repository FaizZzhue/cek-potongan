"use client";

import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { fetchShopProfile, saveShopProfile } from "@/lib/api-client";
import type { DiscountSkuInput } from "@/types/api";

export default function ShopPage() {
  const [shopId, setShopId] = useState<string | null>(null);
  const [platform, setPlatform] = useState("shopee");
  const [category, setCategory] = useState("busana");
  const [skus, setSkus] = useState<DiscountSkuInput[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void fetchShopProfile()
      .then((res) => {
        if (!active || !res.ok || !res.data?.shop) return;
        setShopId(res.data.shop.id);
        setPlatform(res.data.shop.platform);
        setCategory(res.data.shop.category);
        setSkus(res.data.discountSkus.map((s) => ({ sku: s.sku, activeFrom: s.activeFrom })));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    const res = await saveShopProfile(shopId, {
      platform,
      category,
      discountSkus: skus.filter((s) => s.sku.trim() && s.activeFrom.trim()),
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.errorMessage ?? "Gagal menyimpan profil toko.");
      return;
    }
    if (res.data?.shop?.id) setShopId(res.data.shop.id);
    setMessage("Profil toko berhasil disimpan.");
  }

  return (
    <AppShell>
      <section className="max-w-2xl rounded-2xl border border-[var(--color-border)] bg-white p-6 sm:p-7">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Profil toko &amp; SKU diskon</h1>
        <p className="mt-1 text-sm text-[var(--color-ink-muted)]">Pengaturan ini menjadi acuan pemilihan tarif dan diskon biaya layanan 50% saat audit berjalan.</p>

        {loading ? (
          <p role="status" className="mt-5 text-sm text-slate-600">Memuat profil toko...</p>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-5" aria-busy={saving}>
            {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
            {message && <p role="status" aria-live="polite" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-slate-900">{message}</p>}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="shop-platform" className="block text-sm font-medium text-slate-800">Platform</label>
                <select id="shop-platform" value={platform} onChange={(e) => setPlatform(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-white px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]">
                  <option value="shopee">Shopee</option>
                  <option value="tokopedia">Tokopedia</option>
                </select>
              </div>
              <div>
                <label htmlFor="shop-category" className="block text-sm font-medium text-slate-800">Kategori</label>
                <input id="shop-category" type="text" required value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]" />
              </div>
            </div>

            <div className="space-y-3 border-t border-[var(--color-border)] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Daftar SKU Diskon 50%</h2>
                  <p className="text-xs text-[var(--color-ink-muted)]">Diskon hanya diperiksa untuk SKU terdaftar mulai tanggal aktifnya.</p>
                </div>
                <button type="button" onClick={() => setSkus((prev) => [...prev, { sku: "", activeFrom: "2026-11-05" }])} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--color-brand)] bg-white px-4 text-xs font-semibold text-[var(--color-brand)] transition-colors hover:bg-blue-50">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Tambah SKU</span>
                </button>
              </div>

              {skus.length === 0 ? (
                <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-tint)] p-3.5 text-sm text-slate-700">
                  Belum ada SKU diskon terdaftar — pemeriksaan diskon 50% akan dilewati.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {skus.map((skuEntry, idx) => (
                    <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                      <input aria-label={`Kode SKU ${idx + 1}`} placeholder="Kode SKU (mis. BJU-01)" value={skuEntry.sku} onChange={(e) => setSkus((prev) => prev.map((s, i) => (i === idx ? { ...s, sku: e.target.value } : s)))} className="min-h-11 rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]" />
                      <input aria-label={`Tanggal aktif SKU ${idx + 1}`} type="date" value={skuEntry.activeFrom} onChange={(e) => setSkus((prev) => prev.map((s, i) => (i === idx ? { ...s, activeFrom: e.target.value } : s)))} className="min-h-11 rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]" />
                      <button type="button" aria-label={`Hapus SKU ${idx + 1}`} onClick={() => setSkus((prev) => prev.filter((_, i) => i !== idx))} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-full border border-red-200 px-3.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-50">
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3 border-t border-[var(--color-border)] pt-5">
              <button type="submit" disabled={saving} className="min-h-11 rounded-full bg-[var(--color-brand)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)] disabled:opacity-60">
                {saving ? "Menyimpan..." : "Simpan profil"}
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
