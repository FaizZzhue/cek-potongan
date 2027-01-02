"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthShell } from "@/components/AuthShell";
import { confirmPasswordReset, requestPasswordReset } from "@/lib/api-client";

function ResetPasswordContent() {
  const params = useSearchParams();
  const token = params.get("token")?.trim() ?? "";
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function onRequestReset(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setStatus("");
    const res = await requestPasswordReset(email);
    setLoading(false);
    if (!res.ok) setError(res.errorMessage ?? "Permintaan gagal.");
    else setStatus(res.data?.message ?? "Tautan atur ulang kata sandi telah dikirim.");
  }

  async function onConfirmReset(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setStatus("");
    const res = await confirmPasswordReset(token, newPassword);
    setLoading(false);
    if (!res.ok) setError(res.errorMessage ?? "Gagal memperbarui kata sandi.");
    else setStatus(res.data?.message ?? "Kata sandi berhasil diperbarui.");
  }

  return (
    <section className="rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-xs sm:p-7">
      <h1 className="text-xl font-extrabold tracking-tight text-slate-900">{token ? "Buat Kata Sandi Baru" : "Atur Ulang Kata Sandi"}</h1>
      <form onSubmit={token ? onConfirmReset : onRequestReset} className="mt-5 space-y-4" aria-busy={loading}>
        {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
        {status && <p role="status" aria-live="polite" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-slate-900">{status}</p>}
        {token ? (
          <div>
            <label htmlFor="new-password" className="block text-sm font-medium text-slate-800">Kata Sandi Baru (minimal 8 karakter)</label>
            <input id="new-password" type="password" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]" />
          </div>
        ) : (
          <div>
            <label htmlFor="reset-email" className="block text-sm font-medium text-slate-800">Email</label>
            <input id="reset-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]" />
          </div>
        )}
        <button type="submit" disabled={loading} className="min-h-11 w-full rounded-full bg-[var(--color-brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)] disabled:opacity-60">
          {loading ? "Memproses..." : token ? "Simpan Kata Sandi Baru" : "Kirim Tautan Atur Ulang"}
        </button>
      </form>
      <p className="mt-5 text-sm text-slate-700">
        <Link href="/login" className="font-semibold text-[var(--color-brand)] underline">Kembali ke halaman masuk</Link>
      </p>
    </section>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <Suspense fallback={<p className="text-sm text-slate-700">Memuat halaman atur ulang sandi...</p>}>
        <ResetPasswordContent />
      </Suspense>
    </AuthShell>
  );
}
