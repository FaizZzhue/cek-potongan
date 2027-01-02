"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/AuthShell";
import { loginUser } from "@/lib/api-client";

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
    const res = await loginUser(email, password);
    setLoading(false);
    if (!res.ok) {
      setError(res.errorMessage ?? "Gagal masuk. Periksa kembali data Anda.");
      return;
    }
    router.push("/dashboard");
  }

  return (
    <AuthShell>
      <section className="rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-xs sm:p-7">
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Masuk ke CekPotongan</h1>
        <form onSubmit={onSubmit} className="mt-5 space-y-4" aria-busy={loading}>
          {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-800">Email</label>
            <input id="login-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]" />
          </div>
          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-800">Kata Sandi</label>
            <input id="login-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]" />
          </div>
          <button type="submit" disabled={loading} className="min-h-11 w-full rounded-full bg-[var(--color-brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)] disabled:opacity-60">
            {loading ? "Memproses..." : "Masuk"}
          </button>
        </form>
        <div className="mt-5 flex justify-between text-sm text-slate-700">
          <Link href="/reset-password" className="underline hover:text-[var(--color-brand)]">Lupa kata sandi?</Link>
          <Link href="/register" className="font-semibold text-[var(--color-brand)] underline">Daftar akun</Link>
        </div>
      </section>
    </AuthShell>
  );
}
