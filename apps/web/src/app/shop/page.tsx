"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

interface SkuInput {
  sku: string;
  activeFrom: string;
}

export default function ShopPage() {
  const [shopId, setShopId] = useState<string | null>(null);
  const [platform, setPlatform] = useState("shopee");
  const [category, setCategory] = useState("busana");
  const [skus, setSkus] = useState<SkuInput[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/v1/shops")
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { shop: { id: string; platform: string; category: string } | null; discountSkus: SkuInput[] };
        if (data.shop) {
          setShopId(data.shop.id);
          setPlatform(data.shop.platform);
          setCategory(data.shop.category);
          setSkus(data.discountSkus.map((s) => ({ sku: s.sku, activeFrom: s.activeFrom })));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    const url = shopId ? `/api/v1/shops/${shopId}` : "/api/v1/shops";
    const method = shopId ? "PATCH" : "POST";
    try {
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ platform, category, discountSkus: skus.filter((s) => s.sku.trim() && s.activeFrom.trim()) }),
      });
      const data = (await res.json()) as { shop?: { id: string }; error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Gagal menyimpan profil toko.");
        return;
      }
      if (data.shop?.id) setShopId(data.shop.id);
      setMessage("Profil toko berhasil disimpan.");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">Profil Toko &amp; SKU Diskon</h1>
      {loading ? (
        <p role="status" className="mt-4 text-sm text-slate-700">Memuat profil toko...</p>
      ) : (
        <form onSubmit={onSubmit} className="mt-5 space-y-4" aria-busy={saving}>
          {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
          {message && <p role="status" aria-live="polite" className="rounded border border-teal-300 bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="shop-platform" className="block text-sm font-medium text-slate-800">Platform</label>
              <select id="shop-platform" value={platform} onChange={(e) => setPlatform(e.target.value)} className="mt-1 min-h-11 w-full rounded border border-slate-300 bg-white px-3 text-slate-900">
                <option value="shopee">Shopee</option>
                <option value="tokopedia">Tokopedia</option>
              </select>
            </div>
            <div>
              <label htmlFor="shop-category" className="block text-sm font-medium text-slate-800">Kategori</label>
              <input id="shop-category" type="text" required value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 min-h-11 w-full rounded border border-slate-300 px-3 text-slate-900" />
            </div>
          </div>
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Daftar SKU Diskon 50%</h2>
              <button type="button" onClick={() => setSkus((prev) => [...prev, { sku: "", activeFrom: "2026-11-05" }])} className="min-h-11 rounded border border-slate-300 px-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                + Tambah SKU
              </button>
            </div>
            {skus.length === 0 ? (
              <p className="text-sm text-slate-600">Belum ada SKU diskon terdaftar — pemeriksaan diskon 50% akan dilewati.</p>
            ) : (
              skus.map((item, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <input aria-label={`Kode SKU ${idx + 1}`} placeholder="Kode SKU" value={item.sku} onChange={(e) => setSkus((prev) => prev.map((s, i) => (i === idx ? { ...s, sku: e.target.value } : s)))} className="min-h-11 rounded border border-slate-300 px-3 text-slate-900" />
                  <input aria-label={`Tanggal aktif SKU ${idx + 1}`} type="date" value={item.activeFrom} onChange={(e) => setSkus((prev) => prev.map((s, i) => (i === idx ? { ...s, activeFrom: e.target.value } : s)))} className="min-h-11 rounded border border-slate-300 px-3 text-slate-900" />
                  <button type="button" onClick={() => setSkus((prev) => prev.filter((_, i) => i !== idx))} className="min-h-11 rounded border border-red-300 px-3 text-sm text-red-800 hover:bg-red-50">Hapus</button>
                </div>
              ))
            )}
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" disabled={saving} className="min-h-11 rounded bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">
              {saving ? "Menyimpan..." : "Simpan Profil"}
            </button>
            <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded border border-slate-300 px-4 text-sm font-medium text-slate-900 hover:bg-slate-50">Kembali</Link>
          </div>
        </form>
      )}
    </section>
  );
}
