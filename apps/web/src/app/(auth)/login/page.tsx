"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Gagal masuk. Periksa kembali data Anda.");
        return;
      }
      router.push("/dashboard");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">Masuk ke CekPotongan</h1>
      <form onSubmit={onSubmit} className="mt-5 space-y-4" aria-busy={loading}>
        {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-slate-800">Email</label>
          <input id="login-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 min-h-11 w-full rounded border border-slate-300 px-3 text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700" />
        </div>
        <div>
          <label htmlFor="login-password" className="block text-sm font-medium text-slate-800">Kata Sandi</label>
          <input id="login-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded border border-slate-300 px-3 text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700" />
        </div>
        <button type="submit" disabled={loading} className="min-h-11 w-full rounded bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">
          {loading ? "Memproses..." : "Masuk"}
        </button>
      </form>
      <div className="mt-4 flex justify-between text-sm text-slate-700">
        <Link href="/reset-password" className="underline hover:text-slate-900">Lupa kata sandi?</Link>
        <Link href="/register" className="underline hover:text-slate-900">Daftar akun</Link>
      </div>
    </section>
  );
}
