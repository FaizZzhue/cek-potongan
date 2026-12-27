"use client";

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
    <section className="mx-auto max-w-xl rounded-lg border border-red-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">Pengaturan &amp; Hapus Akun</h1>
      <p className="mt-2 text-sm text-slate-700">
        Menghapus akun akan menghapus permanen profil toko, seluruh unggahan, hasil audit, sesi, dan file sementara Anda.
      </p>
      <form onSubmit={onDeleteAccount} className="mt-5 space-y-4" aria-busy={loading}>
        {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
        <div>
          <label htmlFor="confirm-password" className="block text-sm font-medium text-slate-800">Konfirmasi Kata Sandi</label>
          <input id="confirm-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded border border-slate-300 px-3 text-slate-900" />
        </div>
        <button type="submit" disabled={loading} className="min-h-11 rounded bg-red-700 px-5 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-60">
          {loading ? "Menghapus..." : "Hapus Akun & Seluruh Data"}
        </button>
      </form>
    </section>
  );
}
