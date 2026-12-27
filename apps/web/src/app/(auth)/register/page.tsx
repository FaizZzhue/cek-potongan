"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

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
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await res.json()) as { message?: string; error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Pendaftaran gagal.");
        return;
      }
      setSuccess(data.message ?? "Tautan verifikasi telah dikirim.");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">Daftar Akun</h1>
      <form onSubmit={onSubmit} className="mt-5 space-y-4" aria-busy={loading}>
        {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
        {success && <p role="status" aria-live="polite" className="rounded border border-teal-300 bg-teal-50 p-3 text-sm text-teal-900">{success}</p>}
        <div>
          <label htmlFor="reg-name" className="block text-sm font-medium text-slate-800">Nama</label>
          <input id="reg-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-11 w-full rounded border border-slate-300 px-3 text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700" />
        </div>
        <div>
          <label htmlFor="reg-email" className="block text-sm font-medium text-slate-800">Email</label>
          <input id="reg-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 min-h-11 w-full rounded border border-slate-300 px-3 text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700" />
        </div>
        <div>
          <label htmlFor="reg-password" className="block text-sm font-medium text-slate-800">Kata Sandi (minimal 8 karakter)</label>
          <input id="reg-password" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded border border-slate-300 px-3 text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700" />
        </div>
        <button type="submit" disabled={loading} className="min-h-11 w-full rounded bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">
          {loading ? "Memproses..." : "Daftar"}
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-700">
        Sudah punya akun? <Link href="/login" className="underline hover:text-slate-900">Masuk</Link>
      </p>
    </section>
  );
}
