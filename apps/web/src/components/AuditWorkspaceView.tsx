"use client";

import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { exportAuditReport, fetchAuditResults } from "@/lib/api-client";
import type { AuditResultItem, AuditResultsResponse } from "@/types/api";
import { formatCheckTypeLabel, formatRupiah, formatSignedRupiah } from "./audit-formatters";
import { AuditResultsTable } from "./AuditResultsTable";

interface AuditWorkspaceViewProps {
  readonly auditId: string;
  readonly fileName?: string | null;
  readonly showFullTable?: boolean;
}

export function AuditWorkspaceView({ auditId, fileName, showFullTable = false }: AuditWorkspaceViewProps) {
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AuditResultsResponse | null>(null);
  const [reviewItems, setReviewItems] = useState<readonly AuditResultItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [clarificationIds, setClarificationIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState<"csv" | "pdf" | null>(null);

  useEffect(() => {
    if (!auditId) return;
    let active = true;
    setLoading(true);
    setError("");

    void Promise.all([
      fetchAuditResults(auditId, { page, limit: 50, status: statusFilter || undefined }),
      fetchAuditResults(auditId, { page: 1, limit: 10, status: "selisih" }),
    ])
      .then(([mainRes, selisihRes]) => {
        if (!active) return;
        if (!mainRes.ok || !mainRes.data) {
          setError(mainRes.errorMessage ?? "Gagal memuat hasil audit.");
          return;
        }
        setData(mainRes.data);
        const flagged = selisihRes.ok && selisihRes.data && selisihRes.data.items.length > 0
          ? selisihRes.data.items
          : mainRes.data.items.slice(0, 5);
        setReviewItems(flagged);
        setSelectedId((prev) => (prev && flagged.some((r) => r.id === prev) ? prev : (flagged[0]?.id ?? "")));
      })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [auditId, statusFilter, page]);

  async function onExport(format: "csv" | "pdf") {
    setExporting(format);
    setExportError("");
    const res = await exportAuditReport(auditId, format, clarificationIds);
    setExporting(null);
    if (!res.ok || !res.data) {
      setExportError(res.errorMessage ?? `Unduh ${format.toUpperCase()} gagal.`);
      return;
    }
    const url = URL.createObjectURL(res.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = `klarifikasi-${auditId}.${format}`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function toggleClarification(id: string) {
    setClarificationIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const selectedItem = useMemo(
    () => reviewItems.find((row) => row.id === selectedId) ?? reviewItems[0] ?? null,
    [reviewItems, selectedId],
  );

  const causeBars = useMemo(() => {
    if (!data) return [];
    const sorted = [...data.summary.byCheckType].sort((a, b) => b.selisih - a.selisih);
    const maxCount = Math.max(1, ...sorted.map((s) => s.selisih));
    return sorted.map((s) => ({
      checkType: s.checkType,
      label: formatCheckTypeLabel(s.checkType),
      count: s.selisih,
      pct: s.selisih > 0 ? Math.max(8, Math.round((s.selisih / maxCount) * 100)) : 0,
    }));
  }, [data]);

  const totalRows = data?.summary.totalRows ?? 0;
  const sesuaiPct = totalRows > 0 ? ((data?.summary.sesuai ?? 0) / totalRows) * 100 : 0;
  const selisihPct = totalRows > 0 ? ((data?.summary.selisih ?? 0) / totalRows) * 100 : 0;
  const uncertainPct = totalRows > 0 ? ((data?.summary.tidakDapatDipastikan ?? 0) / totalRows) * 100 : 0;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Hasil audit</h1>
          <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
            {fileName ? `${fileName} · ` : ""}
            {data ? `${data.summary.totalRows} pemeriksaan` : "Memuat ringkasan..."}
            {clarificationIds.length > 0 ? ` · ${clarificationIds.length} dipilih untuk klarifikasi` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={exporting !== null || !data} onClick={() => void onExport("csv")} className="min-h-11 rounded-full border border-[var(--color-brand)] bg-white px-5 text-sm font-semibold text-[var(--color-brand)] transition-colors hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] disabled:opacity-50">
            {exporting === "csv" ? "Menyiapkan..." : "Unduh CSV"}
          </button>
          <button type="button" disabled={exporting !== null || !data} onClick={() => void onExport("pdf")} className="min-h-11 rounded-full bg-[var(--color-brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] disabled:opacity-50">
            {exporting === "pdf" ? "Menyiapkan..." : "Unduh PDF"}
          </button>
        </div>
      </div>

      {exportError && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{exportError}</p>}
      {loading && <p role="status" className="rounded-2xl border border-[var(--color-border)] bg-white p-6 text-sm text-slate-600">Memuat hasil audit...</p>}
      {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">{error}</p>}

      {data && (
        <>
          {(data.warnings.duplicateOrderNumbers.length > 0 || data.warnings.unknownFeeColumns.length > 0) && (
            <div role="status" className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                {data.warnings.duplicateOrderNumbers.length > 0 && <p><strong>Pesanan ganda:</strong> {data.warnings.duplicateOrderNumbers.join(", ")}</p>}
                {data.warnings.unknownFeeColumns.length > 0 && <p><strong>Kolom biaya tak dikenal:</strong> {data.warnings.unknownFeeColumns.join(", ")}</p>}
              </div>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-[var(--color-border)] bg-white p-6 lg:col-span-5">
              <p className="text-5xl font-extrabold tabular-nums text-[var(--color-danger-rust)]">{data.summary.selisih}</p>
              <p className="mt-1.5 text-sm text-slate-700">
                dari <strong className="tabular-nums">{data.summary.totalRows}</strong> pemeriksaan berselisih
              </p>
              <div className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${data.summary.sesuai} sesuai, ${data.summary.selisih} selisih, ${data.summary.tidakDapatDipastikan} belum bisa dipastikan`}>
                <div className="bg-[var(--color-bar-ok)]" style={{ width: `${sesuaiPct}%` }} />
                <div className="bg-[var(--color-danger-rust)]" style={{ width: `${selisihPct}%` }} />
                <div className="bg-[var(--color-accent-yellow)]" style={{ width: `${uncertainPct}%` }} />
              </div>
              <p className="mt-3 text-xs text-[var(--color-ink-muted)] tabular-nums">
                {data.summary.sesuai} sesuai, {data.summary.selisih} selisih, {data.summary.tidakDapatDipastikan} belum bisa dipastikan
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-white p-6 lg:col-span-7">
              <h2 className="text-base font-bold text-slate-900">Penyebabnya</h2>
              {causeBars.length === 0 ? (
                <p className="mt-3 text-sm text-slate-600">Belum ada ringkasan pemeriksaan.</p>
              ) : (
                <ul className="mt-4 space-y-3.5">
                  {causeBars.map((bar) => (
                    <li key={bar.checkType} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-800">{bar.label}</span>
                        <span className="font-bold tabular-nums text-slate-900">{bar.count}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-[var(--color-danger-rust)]" style={{ width: `${bar.pct}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-[var(--color-border)] bg-white p-6 lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">Baris yang perlu ditinjau</h2>
                {!showFullTable && (
                  <Link href={`/audits/${auditId}`} className="text-xs font-semibold text-[var(--color-brand)] hover:underline">
                    Lihat semua baris
                  </Link>
                )}
              </div>

              {reviewItems.length === 0 ? (
                <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  Tidak ada baris berselisih pada audit ini.
                </p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {reviewItems.slice(0, 6).map((row) => {
                    const isSelected = selectedItem?.id === row.id;
                    return (
                      <li key={row.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(row.id)}
                          aria-pressed={isSelected}
                          className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
                            isSelected ? "border-[var(--color-brand)] bg-[var(--color-surface-selected)]" : "border-[var(--color-border)] bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">{row.orderNo}</p>
                            <p className="mt-0.5 truncate text-xs text-[var(--color-ink-muted)]">{row.reason || formatCheckTypeLabel(row.checkType)}</p>
                          </div>
                          <span className="shrink-0 text-sm font-bold tabular-nums text-[var(--color-danger-rust)]">
                            {formatRupiah(row.diff !== null ? Math.abs(row.diff) : null)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-white p-6 lg:col-span-6">
              <h2 className="text-base font-bold text-slate-900">Kenapa ini selisih?</h2>
              {!selectedItem ? (
                <p className="mt-4 text-sm text-slate-600">Pilih salah satu baris di sebelah kiri untuk melihat rincian perhitungannya.</p>
              ) : (
                <div className="mt-3 space-y-4">
                  <p className="text-sm text-[var(--color-ink-muted)]">
                    Pesanan <strong className="text-slate-900">{selectedItem.orderNo}</strong>
                    {selectedItem.sku ? ` · SKU ${selectedItem.sku}` : ""} · {formatCheckTypeLabel(selectedItem.checkType)}
                  </p>
                  <dl className="divide-y divide-slate-100 text-sm">
                    <div className="flex items-center justify-between py-2.5">
                      <dt className="text-slate-700">Dipotong / aktual di laporan</dt>
                      <dd className="font-semibold tabular-nums text-slate-900">{formatRupiah(selectedItem.actual)}</dd>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <dt className="text-slate-700">Menurut aturan</dt>
                      <dd className="font-semibold tabular-nums text-slate-900">{formatRupiah(selectedItem.expected)}</dd>
                    </div>
                  </dl>
                  <div className="flex items-center justify-between rounded-xl bg-[var(--color-accent-yellow)] px-4 py-3 text-sm font-bold text-slate-950">
                    <span>Selisih</span>
                    <span className="tabular-nums">{formatSignedRupiah(selectedItem.diff)}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                    <strong>Dasar:</strong> {selectedItem.reason || "-"}
                    {selectedItem.ruleVersion !== null ? ` (versi v${selectedItem.ruleVersion})` : ""}
                    {selectedItem.isIllustrative ? " · tarif ilustratif" : ""}
                    {selectedItem.ruleSourceUrl && (
                      <> · <a href={selectedItem.ruleSourceUrl} target="_blank" rel="noreferrer" className="font-semibold text-[var(--color-brand)] underline">Lihat sumber dan versi</a></>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => toggleClarification(selectedItem.id)}
                    aria-pressed={clarificationIds.includes(selectedItem.id)}
                    className={`min-h-11 rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
                      clarificationIds.includes(selectedItem.id)
                        ? "border border-[var(--color-brand)] bg-blue-50 text-[var(--color-brand)]"
                        : "bg-[var(--color-brand)] text-white hover:bg-[var(--color-brand-hover)]"
                    }`}
                  >
                    {clarificationIds.includes(selectedItem.id) ? "Keluarkan dari klarifikasi" : "Masukkan ke klarifikasi"}
                  </button>
                </div>
              )}
            </div>
          </div>

          {showFullTable && (
            <AuditResultsTable
              data={data}
              statusFilter={statusFilter}
              page={page}
              onChangeFilter={(nextStatus) => { setStatusFilter(nextStatus); setPage(1); }}
              onChangePage={setPage}
            />
          )}
        </>
      )}
    </section>
  );
}
