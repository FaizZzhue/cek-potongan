"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";

function VerifyEmailContent() {
  const params = useSearchParams();
  const token = params.get("token")?.trim() ?? "";
  const [state, setState] = useState<"ready" | "loading" | "success" | "error" | "idle">(token ? "ready" : "idle");
  const [message, setMessage] = useState("");
  const [resendEmail, setResendEmail] = useState("");
  const [resendStatus, setResendStatus] = useState("");

  async function onConfirmVerify() {
    if (!token) return;
    setState("loading");
    setMessage("");
    try {
      const res = await fetch("/api/v1/auth/verify-email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as { message?: string; error?: { message?: string } };
      if (res.ok) {
        setState("success");
        setMessage(data.message ?? "Email berhasil diverifikasi.");
      } else {
        setState("error");
        setMessage(data.error?.message ?? "Token verifikasi tidak valid atau kedaluwarsa.");
      }
    } catch {
      setState("error");
      setMessage("Gagal terhubung ke server.");
    }
  }

  async function onResend(e: FormEvent) {
    e.preventDefault();
    setResendStatus("");
    const res = await fetch("/api/v1/auth/resend-verification", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: resendEmail }),
    });
    const data = (await res.json()) as { message?: string; error?: { message?: string } };
    setResendStatus(res.ok ? (data.message ?? "Tautan verifikasi baru dikirim.") : (data.error?.message ?? "Gagal mengirim ulang."));
  }

  return (
    <section className="mx-auto max-w-md space-y-4 rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">Verifikasi Email</h1>
      {state === "ready" && (
        <div className="space-y-3">
          <p className="text-sm text-slate-700">Tekan tombol di bawah untuk menyelesaikan verifikasi email akun Anda.</p>
          <button type="button" onClick={onConfirmVerify} className="min-h-11 w-full rounded bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800">
            Verifikasi Email Sekarang
          </button>
        </div>
      )}
      {state === "loading" && <p role="status" aria-live="polite" className="text-sm text-slate-700">Memverifikasi tautan Anda...</p>}
      {state === "success" && (
        <div role="status" aria-live="polite" className="space-y-3 rounded border border-teal-300 bg-teal-50 p-4 text-sm text-teal-900">
          <p>{message}</p>
          <Link href="/login" className="inline-flex min-h-11 items-center rounded bg-teal-700 px-4 font-medium text-white hover:bg-teal-800">
            Lanjut ke Halaman Masuk
          </Link>
        </div>
      )}
      {state === "error" && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">{message}</p>}
      {(state === "idle" || state === "error") && (
        <form onSubmit={onResend} className="space-y-3 pt-2">
          <label htmlFor="resend-email" className="block text-sm font-medium text-slate-800">Kirim ulang tautan verifikasi</label>
          <input id="resend-email" type="email" required value={resendEmail} onChange={(e) => setResendEmail(e.target.value)} placeholder="nama@toko.id" className="min-h-11 w-full rounded border border-slate-300 px-3 text-slate-900" />
          <button type="submit" className="min-h-11 w-full rounded bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800">Kirim Ulang Tautan</button>
          {resendStatus && <p role="status" aria-live="polite" className="text-sm text-slate-700">{resendStatus}</p>}
        </form>
      )}
    </section>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-700">Memuat halaman verifikasi...</p>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
