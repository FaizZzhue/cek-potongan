"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

interface CheckSummary {
  readonly checkType: string;
  readonly sesuai: number;
  readonly selisih: number;
  readonly tidakDapatDipastikan: number;
  readonly totalDiff: number;
  readonly meaning: string;
}

interface AuditItem {
  readonly id: string;
  readonly orderNo: string;
  readonly sku: string | null;
  readonly checkType: string;
  readonly status: string;
  readonly reason: string;
  readonly actual: number | null;
  readonly expected: number | null;
  readonly diff: number | null;
  readonly ruleVersion: number | null;
  readonly ruleSourceUrl: string | null;
  readonly isIllustrative: boolean;
}

interface ResultsResponse {
  readonly status: string;
  readonly hasIllustrativeRules: boolean;
  readonly warnings: { readonly duplicateOrderNumbers: string[]; readonly unknownFeeColumns: string[] };
  readonly summary: { readonly totalRows: number; readonly sesuai: number; readonly selisih: number; readonly tidakDapatDipastikan: number; readonly byCheckType: CheckSummary[] };
  readonly pagination: { readonly page: number; readonly limit: number; readonly totalFiltered: number };
  readonly items: AuditItem[];
}

export default function AuditResultsPage() {
  const params = useParams<{ id: string }>();
  const auditId = params?.id ?? "";
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ResultsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!auditId) return;
    setLoading(true);
    const qs = new URLSearchParams({ page: String(page), limit: "50" });
    if (statusFilter) qs.set("status", statusFilter);
    fetch(`/api/v1/audits/${auditId}/results?${qs.toString()}`)
      .then(async (res) => {
        const json = (await res.json()) as ResultsResponse & { error?: { message?: string } };
        if (!res.ok) setError(json.error?.message ?? "Gagal memuat hasil audit.");
        else setData(json);
      })
      .catch(() => setError("Gagal terhubung ke server."))
      .finally(() => setLoading(false));
  }, [auditId, statusFilter, page]);

  async function onExport(format: "csv" | "pdf") {
    setExporting(true);
    try {
      const res = await fetch(`/api/v1/audits/${auditId}/exports`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format }),
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `klarifikasi-${auditId}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">Hasil Audit Potongan</h1>
        <div className="flex gap-2">
          <button type="button" disabled={exporting} onClick={() => onExport("csv")} className="min-h-11 rounded bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">Ekspor CSV</button>
          <button type="button" disabled={exporting} onClick={() => onExport("pdf")} className="min-h-11 rounded border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-60">Ekspor PDF</button>
        </div>
      </div>

      {loading && <p role="status" className="text-sm text-slate-700">Memuat hasil audit...</p>}
      {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-4 text-sm text-red-900">{error}</p>}

      {data && (
        <>
          {data.hasIllustrativeRules && (
            <div role="status" className="rounded border border-amber-400 bg-amber-50 p-4 text-sm font-medium text-amber-950">
              Tarif Ilustratif (Data Uji — Bukan Tarif Resmi).
            </div>
          )}
          {(data.warnings.duplicateOrderNumbers.length > 0 || data.warnings.unknownFeeColumns.length > 0) && (
            <div role="status" className="space-y-1 rounded border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              {data.warnings.duplicateOrderNumbers.length > 0 && <p>Peringatan pesanan ganda: {data.warnings.duplicateOrderNumbers.join(", ")}</p>}
              {data.warnings.unknownFeeColumns.length > 0 && <p>Kolom biaya tidak dikenal (tidak dapat dipastikan): {data.warnings.unknownFeeColumns.join(", ")}</p>}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {data.summary.byCheckType.map((entry) => (
              <div key={entry.checkType} className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-sm font-semibold text-slate-900">{entry.checkType}</p>
                <p className="mt-1 text-sm text-slate-700">Sesuai: {entry.sesuai} · Selisih: {entry.selisih} · Tidak dapat dipastikan: {entry.tidakDapatDipastikan}</p>
                <p className="mt-1 text-sm font-medium text-slate-900">Jumlah selisih: Rp{entry.totalDiff.toLocaleString("id-ID")}</p>
                <p className="mt-1 text-xs text-slate-600">{entry.meaning}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {["", "selisih", "tidak_dapat_dipastikan", "sesuai"].map((st) => (
              <button
                key={st || "all"}
                type="button"
                onClick={() => { setStatusFilter(st); setPage(1); }}
                className={`min-h-11 rounded px-3 text-sm font-medium ${statusFilter === st ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-800"}`}
              >
                {st === "" ? "Semua" : st}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-800">
                <tr>
                  <th className="p-3">Pesanan</th>
                  <th className="p-3">Pemeriksaan</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Aktual</th>
                  <th className="p-3">Seharusnya</th>
                  <th className="p-3">Selisih</th>
                  <th className="p-3">Alasan &amp; Aturan</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100">
                    <td className="p-3 font-medium text-slate-900">{item.orderNo}</td>
                    <td className="p-3 text-slate-700">{item.checkType}</td>
                    <td className="p-3 text-slate-800">{item.status}</td>
                    <td className="p-3 text-slate-800">{item.actual ?? "-"}</td>
                    <td className="p-3 text-slate-800">{item.expected ?? "-"}</td>
                    <td className="p-3 text-slate-800">{item.diff ?? "-"}</td>
                    <td className="p-3 text-slate-700">
                      {item.reason || "-"}
                      {item.ruleVersion !== null && ` (v${item.ruleVersion})`}
                      {item.ruleSourceUrl && (
                        <> · <a href={item.ruleSourceUrl} target="_blank" rel="noreferrer" className="underline">Sumber</a></>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-sm text-slate-700">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="min-h-11 rounded border border-slate-300 px-3 disabled:opacity-50">Sebelumnya</button>
            <span>Halaman {data.pagination.page} · Total {data.pagination.totalFiltered} baris</span>
            <button type="button" disabled={page * data.pagination.limit >= data.pagination.totalFiltered} onClick={() => setPage((p) => p + 1)} className="min-h-11 rounded border border-slate-300 px-3 disabled:opacity-50">Berikutnya</button>
          </div>
        </>
      )}
      <Link href="/dashboard" className="inline-flex min-h-11 items-center text-sm text-slate-700 underline">Kembali ke Dashboard</Link>
    </section>
  );
}
