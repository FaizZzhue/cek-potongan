"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";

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
    try {
      const res = await fetch("/api/v1/auth/reset", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
      const data = (await res.json()) as { message?: string; error?: { message?: string } };
      if (!res.ok) setError(data.error?.message ?? "Permintaan gagal.");
      else setStatus(data.message ?? "Tautan atur ulang kata sandi telah dikirim.");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  async function onConfirmReset(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setStatus("");
    try {
      const res = await fetch("/api/v1/auth/reset/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, newPassword }) });
      const data = (await res.json()) as { message?: string; error?: { message?: string } };
      if (!res.ok) setError(data.error?.message ?? "Gagal memperbarui kata sandi.");
      else setStatus(data.message ?? "Kata sandi berhasil diperbarui.");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">{token ? "Buat Kata Sandi Baru" : "Atur Ulang Kata Sandi"}</h1>
      <form onSubmit={token ? onConfirmReset : onRequestReset} className="mt-5 space-y-4" aria-busy={loading}>
        {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
        {status && <p role="status" aria-live="polite" className="rounded border border-teal-300 bg-teal-50 p-3 text-sm text-teal-900">{status}</p>}
        {token ? (
          <div>
            <label htmlFor="new-password" className="block text-sm font-medium text-slate-800">Kata Sandi Baru (minimal 8 karakter)</label>
            <input id="new-password" type="password" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded border border-slate-300 px-3 text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700" />
          </div>
        ) : (
          <div>
            <label htmlFor="reset-email" className="block text-sm font-medium text-slate-800">Email</label>
            <input id="reset-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 min-h-11 w-full rounded border border-slate-300 px-3 text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700" />
          </div>
        )}
        <button type="submit" disabled={loading} className="min-h-11 w-full rounded bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">
          {loading ? "Memproses..." : token ? "Simpan Kata Sandi Baru" : "Kirim Tautan Atur Ulang"}
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-700">
        <Link href="/login" className="underline hover:text-slate-900">Kembali ke halaman masuk</Link>
      </p>
    </section>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-700">Memuat halaman atur ulang sandi...</p>}>
      <ResetPasswordContent />
    </Suspense>
  );
}
