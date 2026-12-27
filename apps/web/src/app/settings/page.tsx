"use client";

import { AlertTriangle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function SettingsPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onDeleteAccount(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/account", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Gagal menghapus akun.");
        return;
      }
      router.push("/");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link href="/dashboard" className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali ke Dashboard</span>
      </Link>

      <section className="rounded-lg border border-red-200 bg-white p-6">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Pengaturan &amp; Hapus Akun</h1>
            <p className="mt-1 text-sm text-slate-600">
              Tindakan ini permanen dan tidak dapat dibatalkan. Profil toko, seluruh unggahan, hasil audit, sesi, dan berkas sementara akan dihapus.
            </p>
          </div>
        </div>

        <form onSubmit={onDeleteAccount} className="mt-5 space-y-4 border-t border-slate-200 pt-5" aria-busy={loading}>
          {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
          <div>
            <label htmlFor="confirm-password" className="block text-sm font-medium text-slate-800">Konfirmasi Kata Sandi</label>
            <input id="confirm-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-slate-300 px-3 text-slate-900 focus-visible:outline-2 focus-visible:outline-red-700" />
          </div>
          <button type="submit" disabled={loading} className="min-h-11 rounded-md bg-red-700 px-5 text-sm font-medium text-white transition-colors hover:bg-red-800 disabled:opacity-60">
            {loading ? "Menghapus..." : "Hapus Akun & Seluruh Data"}
          </button>
        </form>
      </section>
    </div>
  );
}
