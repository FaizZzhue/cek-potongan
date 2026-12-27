"use client";

import { AlertTriangle, ArrowLeft, Download } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { formatAuditStatusLabel, formatCheckTypeLabel, formatRupiah, formatSignedRupiah } from "@/components/audit-formatters";
import { StatusBadge } from "@/components/StatusBadge";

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
  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState<"csv" | "pdf" | null>(null);

  useEffect(() => {
    if (!auditId) return;
    setLoading(true);
    setError("");
    const qs = new URLSearchParams({ page: String(page), limit: "50" });
    if (statusFilter) qs.set("status", statusFilter);
    fetch(`/api/v1/audits/${auditId}/results?${qs.toString()}`, { credentials: "include" })
      .then(async (res) => {
        const json = (await res.json()) as ResultsResponse & { error?: { message?: string } };
        if (!res.ok) setError(json.error?.message ?? "Gagal memuat hasil audit.");
        else setData(json);
      })
      .catch(() => setError("Gagal terhubung ke server."))
      .finally(() => setLoading(false));
  }, [auditId, statusFilter, page]);

  async function onExport(format: "csv" | "pdf") {
    setExporting(format);
    setExportError("");
    try {
      const res = await fetch(`/api/v1/audits/${auditId}/exports`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format }),
        credentials: "include",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setExportError(body.error?.message ?? `Ekspor ${format.toUpperCase()} gagal.`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `klarifikasi-${auditId}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportError("Gagal mengunduh file ekspor.");
    } finally {
      setExporting(null);
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.pagination.totalFiltered / data.pagination.limit)) : 1;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/dashboard" className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke Dashboard</span>
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Hasil Audit Potongan</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={exporting !== null} onClick={() => void onExport("csv")} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60">
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exporting === "csv" ? "Menyiapkan CSV..." : "Ekspor CSV"}</span>
          </button>
          <button type="button" disabled={exporting !== null} onClick={() => void onExport("pdf")} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-60">
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exporting === "pdf" ? "Menyiapkan PDF..." : "Ekspor PDF"}</span>
          </button>
        </div>
      </div>

      {exportError && <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">{exportError}</p>}
      {loading && <p role="status" className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-600">Memuat hasil audit...</p>}
      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900">{error}</p>}

      {data && (
        <>
          {data.hasIllustrativeRules && (
            <div role="status" className="flex items-start gap-2.5 rounded-md border border-amber-400 bg-amber-50 p-4 text-sm font-medium text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Tarif Ilustratif (Data Uji — Bukan Tarif Resmi). Gunakan hanya untuk pengujian dan demonstrasi.</span>
            </div>
          )}

          {(data.warnings.duplicateOrderNumbers.length > 0 || data.warnings.unknownFeeColumns.length > 0) && (
            <div role="status" className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              {data.warnings.duplicateOrderNumbers.length > 0 && <p><strong>Pesanan ganda:</strong> {data.warnings.duplicateOrderNumbers.join(", ")}</p>}
              {data.warnings.unknownFeeColumns.length > 0 && <p><strong>Kolom biaya tidak dikenal (tidak dapat dipastikan):</strong> {data.warnings.unknownFeeColumns.join(", ")}</p>}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {data.summary.byCheckType.map((entry) => (
              <div key={entry.checkType} className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{formatCheckTypeLabel(entry.checkType)}</p>
                  <p className={`text-sm font-semibold tabular-nums ${entry.totalDiff !== 0 ? "text-red-800" : "text-teal-800"}`}>
                    {formatSignedRupiah(entry.totalDiff)}
                  </p>
                </div>
                <p className="mt-1.5 text-xs text-slate-700 tabular-nums">
                  Sesuai: <strong>{entry.sesuai}</strong> · Selisih: <strong className={entry.selisih > 0 ? "text-red-800" : ""}>{entry.selisih}</strong> · Tidak dapat dipastikan: <strong>{entry.tidakDapatDipastikan}</strong>
                </p>
                <p className="mt-1.5 text-xs text-slate-500">{entry.meaning}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter status pemeriksaan">
            {[
              { value: "", label: "Semua", count: data.summary.totalRows },
              { value: "selisih", label: "Selisih", count: data.summary.selisih },
              { value: "tidak_dapat_dipastikan", label: "Tidak Dapat Dipastikan", count: data.summary.tidakDapatDipastikan },
              { value: "sesuai", label: "Sesuai", count: data.summary.sesuai },
            ].map((opt) => (
              <button
                key={opt.value || "all"}
                type="button"
                aria-pressed={statusFilter === opt.value}
                onClick={() => { setStatusFilter(opt.value); setPage(1); }}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors ${
                  statusFilter === opt.value
                    ? "bg-slate-900 text-white"
                    : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                <span>{opt.label}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${statusFilter === opt.value ? "bg-slate-700 text-slate-100" : "bg-slate-100 text-slate-700"}`}>
                  {opt.count}
                </span>
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Pesanan</th>
                  <th className="px-4 py-3">Pemeriksaan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aktual</th>
                  <th className="px-4 py-3 text-right">Seharusnya</th>
                  <th className="px-4 py-3 text-right">Selisih</th>
                  <th className="px-4 py-3">Alasan &amp; Dasar Aturan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-600">
                      Tidak ada baris dengan status {statusFilter ? formatAuditStatusLabel(statusFilter) : "ini"}.
                    </td>
                  </tr>
                ) : (
                  data.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <div>{item.orderNo}</div>
                        {item.sku && <div className="text-xs font-normal text-slate-500">SKU: {item.sku}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{formatCheckTypeLabel(item.checkType)}</td>
                      <td className="px-4 py-3"><StatusBadge status={item.status} /></td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-800">{formatRupiah(item.actual)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-800">{formatRupiah(item.expected)}</td>
                      <td className={`px-4 py-3 text-right font-medium tabular-nums ${item.diff !== null && item.diff !== 0 ? "text-red-800" : "text-slate-700"}`}>
                        {formatSignedRupiah(item.diff)}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <span>{item.reason || "-"}</span>
                        {item.ruleVersion !== null && <span className="ml-1 text-xs text-slate-500">(v{item.ruleVersion})</span>}
                        {item.ruleSourceUrl && (
                          <> · <a href={item.ruleSourceUrl} target="_blank" rel="noreferrer" className="text-teal-700 underline underline-offset-2 hover:text-teal-900">Sumber</a></>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="min-h-11 rounded-md border border-slate-300 bg-white px-4 font-medium transition-colors hover:bg-slate-50 disabled:opacity-50">
              Sebelumnya
            </button>
            <span className="tabular-nums">Halaman {data.pagination.page} dari {totalPages} · Total {data.pagination.totalFiltered} baris</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="min-h-11 rounded-md border border-slate-300 bg-white px-4 font-medium transition-colors hover:bg-slate-50 disabled:opacity-50">
              Berikutnya
            </button>
          </div>
        </>
      )}
    </section>
  );
}
