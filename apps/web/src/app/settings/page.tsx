"use client";

import { AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { deleteAccount } from "@/lib/api-client";

export default function SettingsPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onDeleteAccount(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await deleteAccount(password);
    setLoading(false);
    if (!res.ok) {
      setError(res.errorMessage ?? "Gagal menghapus akun.");
      return;
    }
    router.push("/");
  }

  return (
    <AppShell>
      <section className="max-w-xl rounded-2xl border border-red-200 bg-white p-6 sm:p-7">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-danger-rust)]" aria-hidden="true" />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Pengaturan &amp; hapus akun</h1>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Tindakan ini permanen dan tidak dapat dibatalkan. Profil toko, seluruh unggahan, hasil audit, sesi, dan berkas sementara akan dihapus.
            </p>
          </div>
        </div>

        <form onSubmit={onDeleteAccount} className="mt-5 space-y-4 border-t border-[var(--color-border)] pt-5" aria-busy={loading}>
          {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
          <div>
            <label htmlFor="confirm-password" className="block text-sm font-medium text-slate-800">Konfirmasi Kata Sandi</label>
            <input id="confirm-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-red-700" />
          </div>
          <button type="submit" disabled={loading} className="min-h-11 rounded-full bg-red-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-red-800 disabled:opacity-60">
            {loading ? "Menghapus..." : "Hapus akun & seluruh data"}
          </button>
        </form>
      </section>
    </AppShell>
  );
}
