import { AlertTriangle, CheckCircle2, Clock, HelpCircle, XCircle } from "lucide-react";
import { formatAuditStatusLabel, formatUploadStatusLabel } from "./audit-formatters";

interface StatusBadgeProps {
  readonly status: string;
  readonly kind?: "audit" | "upload";
}

const BADGE_STYLES: Readonly<Record<string, string>> = {
  sesuai: "border-teal-200 bg-teal-50 text-teal-900",
  parsed: "border-teal-200 bg-teal-50 text-teal-900",
  completed: "border-teal-200 bg-teal-50 text-teal-900",
  selisih: "border-red-200 bg-red-50 text-red-900",
  failed: "border-red-200 bg-red-50 text-red-900",
  tidak_dapat_dipastikan: "border-amber-300 bg-amber-50 text-amber-950",
  needs_mapping: "border-amber-300 bg-amber-50 text-amber-950",
  uploaded: "border-slate-300 bg-slate-100 text-slate-800",
  queued: "border-slate-300 bg-slate-100 text-slate-800",
  running: "border-slate-300 bg-slate-100 text-slate-800",
};

function renderStatusIcon(status: string) {
  if (status === "sesuai" || status === "parsed" || status === "completed") {
    return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  if (status === "selisih" || status === "failed") {
    return <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  if (status === "tidak_dapat_dipastikan" || status === "needs_mapping") {
    return <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  if (status === "uploaded" || status === "queued" || status === "running") {
    return <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  return <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
}

export function StatusBadge({ status, kind = "audit" }: StatusBadgeProps) {
  const label = kind === "upload" ? formatUploadStatusLabel(status) : formatAuditStatusLabel(status);
  const tone = BADGE_STYLES[status] ?? "border-slate-300 bg-slate-100 text-slate-800";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      {renderStatusIcon(status)}
      <span>{label}</span>
    </span>
  );
}
