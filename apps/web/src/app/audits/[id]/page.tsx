"use client";

import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { AuditWorkspaceView } from "@/components/AuditWorkspaceView";

export default function AuditResultsPage() {
  const params = useParams<{ id: string }>();
  const auditId = params?.id ?? "";

  return (
    <AppShell>
      <AuditWorkspaceView auditId={auditId} showFullTable />
    </AppShell>
  );
}
