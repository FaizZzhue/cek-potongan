"use client";

import { useEffect, useState } from "react";

interface FeeRuleItem {
  readonly id: string;
  readonly platform: string;
  readonly feeType: string;
  readonly category: string;
  readonly rate: string | null;
  readonly fixedAmount: number | null;
  readonly validFrom: string;
  readonly version: number;
  readonly sourceUrl: string;
  readonly isIllustrative: boolean;
  readonly publishedAt: string | null;
}

export default function AdminFeeRulesPage() {
  const [rules, setRules] = useState<FeeRuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/v1/admin/fee-rules")
      .then(async (res) => {
        const data = (await res.json()) as { rules?: FeeRuleItem[]; error?: { message?: string } };
        if (!res.ok) setError(data.error?.message ?? "Akses ditolak atau gagal memuat aturan.");
        else setRules(data.rules ?? []);
      })
      .catch(() => setError("Gagal terhubung ke server."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Manajemen Versi Aturan Tarif (Admin)</h1>
      {loading && <p role="status" className="text-sm text-slate-700">Memuat daftar aturan...</p>}
      {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {!loading && !error && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-800">
              <tr>
                <th className="p-3">Platform / Kategori</th>
                <th className="p-3">Jenis Biaya</th>
                <th className="p-3">Nilai</th>
                <th className="p-3">Berlaku Mulai</th>
                <th className="p-3">Versi &amp; Status</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="p-3 font-medium text-slate-900">{r.platform} / {r.category}</td>
                  <td className="p-3 text-slate-700">{r.feeType}</td>
                  <td className="p-3 text-slate-800">{r.fixedAmount !== null ? `Rp${r.fixedAmount}` : `${r.rate ?? "-"}%`}</td>
                  <td className="p-3 text-slate-700">{r.validFrom}</td>
                  <td className="p-3 text-slate-800">
                    v{r.version} · {r.publishedAt ? "Terbit (Terkunci)" : "Draft"}
                    {r.isIllustrative && " · Ilustratif"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
