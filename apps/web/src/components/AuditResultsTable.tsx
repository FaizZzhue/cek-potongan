"use client";

import type { AuditResultsResponse } from "@/types/api";
import { formatAuditStatusLabel, formatCheckTypeLabel, formatRupiah, formatSignedRupiah } from "./audit-formatters";
import { StatusBadge } from "./StatusBadge";

interface AuditResultsTableProps {
  readonly data: AuditResultsResponse;
  readonly statusFilter: string;
  readonly page: number;
  readonly onChangeFilter: (status: string) => void;
  readonly onChangePage: (nextPage: number) => void;
}

export function AuditResultsTable({ data, statusFilter, page, onChangeFilter, onChangePage }: AuditResultsTableProps) {
  const totalPages = Math.max(1, Math.ceil(data.pagination.totalFiltered / data.pagination.limit));

  return (
    <div className="space-y-4 pt-2">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter status pemeriksaan">
        {[
          { value: "", label: "Semua", count: data.summary.totalRows },
          { value: "selisih", label: "Selisih", count: data.summary.selisih },
          { value: "tidak_dapat_dipastikan", label: "Belum dipastikan", count: data.summary.tidakDapatDipastikan },
          { value: "sesuai", label: "Sesuai", count: data.summary.sesuai },
        ].map((opt) => (
          <button
            key={opt.value || "all"}
            type="button"
            aria-pressed={statusFilter === opt.value}
            onClick={() => onChangeFilter(opt.value)}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors ${
              statusFilter === opt.value
                ? "bg-[var(--color-brand)] text-white"
                : "border border-[var(--color-border)] bg-white text-slate-800 hover:bg-slate-50"
            }`}
          >
            <span>{opt.label}</span>
            <span className={`rounded-full px-1.5 py-0.5 tabular-nums ${statusFilter === opt.value ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"}`}>
              {opt.count}
            </span>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--color-border)] bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Pesanan</th>
              <th className="px-4 py-3">Pemeriksaan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aktual</th>
              <th className="px-4 py-3 text-right">Seharusnya</th>
              <th className="px-4 py-3 text-right">Selisih</th>
              <th className="px-4 py-3">Alasan &amp; Aturan</th>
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
              data.items.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <div>{row.orderNo}</div>
                    {row.sku && <div className="text-xs font-normal text-slate-500">SKU: {row.sku}</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{formatCheckTypeLabel(row.checkType)}</td>
                  <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-800">{formatRupiah(row.actual)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-800">{formatRupiah(row.expected)}</td>
                  <td className={`px-4 py-3 text-right font-semibold tabular-nums ${row.diff !== null && row.diff !== 0 ? "text-[var(--color-danger-rust)]" : "text-slate-700"}`}>
                    {formatSignedRupiah(row.diff)}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <span>{row.reason || "-"}</span>
                    {row.ruleVersion !== null && <span className="ml-1 text-xs text-slate-500">(v{row.ruleVersion})</span>}
                    {row.ruleSourceUrl && (
                      <> · <a href={row.ruleSourceUrl} target="_blank" rel="noreferrer" className="font-medium text-[var(--color-brand)] underline">Sumber</a></>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
        <button type="button" disabled={page <= 1} onClick={() => onChangePage(page - 1)} className="min-h-11 rounded-full border border-[var(--color-border)] bg-white px-5 font-medium transition-colors hover:bg-slate-50 disabled:opacity-50">
          Sebelumnya
        </button>
        <span className="tabular-nums">Halaman {data.pagination.page} dari {totalPages} · Total {data.pagination.totalFiltered} baris</span>
        <button type="button" disabled={page >= totalPages} onClick={() => onChangePage(page + 1)} className="min-h-11 rounded-full border border-[var(--color-border)] bg-white px-5 font-medium transition-colors hover:bg-slate-50 disabled:opacity-50">
          Berikutnya
        </button>
      </div>
    </div>
  );
}
