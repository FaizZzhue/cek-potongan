"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/AuthShell";
import { registerUser } from "@/lib/api-client";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");
    const res = await registerUser(name, email, password);
    setLoading(false);
    if (!res.ok) {
      setError(res.errorMessage ?? "Pendaftaran gagal.");
      return;
    }
    setSuccess(res.data?.message ?? "Tautan verifikasi telah dikirim.");
  }

  return (
    <AuthShell>
      <section className="rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-xs sm:p-7">
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Daftar Akun</h1>
        <form onSubmit={onSubmit} className="mt-5 space-y-4" aria-busy={loading}>
          {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
          {success && <p role="status" aria-live="polite" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-slate-900">{success}</p>}
          <div>
            <label htmlFor="reg-name" className="block text-sm font-medium text-slate-800">Nama</label>
            <input id="reg-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]" />
          </div>
          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-slate-800">Email</label>
            <input id="reg-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]" />
          </div>
          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-slate-800">Kata Sandi (minimal 8 karakter)</label>
            <input id="reg-password" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]" />
          </div>
          <button type="submit" disabled={loading} className="min-h-11 w-full rounded-full bg-[var(--color-brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)] disabled:opacity-60">
            {loading ? "Memproses..." : "Daftar"}
          </button>
        </form>
        <p className="mt-5 text-sm text-slate-700">
          Sudah punya akun? <Link href="/login" className="font-semibold text-[var(--color-brand)] underline">Masuk</Link>
        </p>
      </section>
    </AuthShell>
  );
}
