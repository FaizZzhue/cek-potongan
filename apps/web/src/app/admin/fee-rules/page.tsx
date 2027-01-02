"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { fetchAdminFeeRules } from "@/lib/api-client";
import type { FeeRuleItem } from "@/types/api";

export default function AdminFeeRulesPage() {
  const [rules, setRules] = useState<readonly FeeRuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void fetchAdminFeeRules()
      .then((res) => {
        if (!active) return;
        if (!res.ok) setError(res.errorMessage ?? "Akses ditolak atau gagal memuat aturan.");
        else setRules(res.data?.rules ?? []);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <AppShell>
      <section className="space-y-4">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Manajemen versi aturan tarif (Admin)</h1>
        {loading && <p role="status" className="rounded-2xl border border-[var(--color-border)] bg-white p-5 text-sm text-slate-600">Memuat daftar aturan...</p>}
        {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
        {!loading && !error && (
          <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--color-border)] bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Platform / Kategori</th>
                  <th className="px-4 py-3">Jenis Biaya</th>
                  <th className="px-4 py-3">Nilai</th>
                  <th className="px-4 py-3">Berlaku Mulai</th>
                  <th className="px-4 py-3">Versi &amp; Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rules.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-600">Belum ada aturan tarif tersimpan.</td>
                  </tr>
                ) : (
                  rules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">{rule.platform} / {rule.category}</td>
                      <td className="px-4 py-3 text-slate-700">{rule.feeType}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-800">{rule.fixedAmount !== null ? `Rp${rule.fixedAmount.toLocaleString("id-ID")}` : `${rule.rate ?? "-"}%`}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-700">{rule.validFrom}</td>
                      <td className="px-4 py-3 text-slate-800">
                        v{rule.version} · {rule.publishedAt ? "Terbit (Terkunci)" : "Draft"}
                        {rule.isIllustrative && " · Ilustratif"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppShell>
  );
}
