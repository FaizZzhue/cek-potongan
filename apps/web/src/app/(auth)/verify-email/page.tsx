"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthShell } from "@/components/AuthShell";
import { resendVerificationEmail, verifyEmailToken } from "@/lib/api-client";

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
    const res = await verifyEmailToken(token);
    if (res.ok) {
      setState("success");
      setMessage(res.data?.message ?? "Email berhasil diverifikasi.");
    } else {
      setState("error");
      setMessage(res.errorMessage ?? "Token verifikasi tidak valid atau kedaluwarsa.");
    }
  }

  async function onResend(e: FormEvent) {
    e.preventDefault();
    setResendStatus("");
    const res = await resendVerificationEmail(resendEmail);
    setResendStatus(res.ok ? (res.data?.message ?? "Tautan verifikasi baru dikirim.") : (res.errorMessage ?? "Gagal mengirim ulang."));
  }

  return (
    <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-xs sm:p-7">
      <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Verifikasi Email</h1>
      {state === "ready" && (
        <div className="space-y-3">
          <p className="text-sm text-[var(--color-ink-muted)]">Tekan tombol di bawah untuk menyelesaikan verifikasi email akun Anda.</p>
          <button type="button" onClick={onConfirmVerify} className="min-h-11 w-full rounded-full bg-[var(--color-brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)]">
            Verifikasi Email Sekarang
          </button>
        </div>
      )}
      {state === "loading" && <p role="status" aria-live="polite" className="text-sm text-slate-700">Memverifikasi tautan Anda...</p>}
      {state === "success" && (
        <div role="status" aria-live="polite" className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-900">
          <p>{message}</p>
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-full bg-[var(--color-brand)] px-5 font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)]">
            Lanjut ke Halaman Masuk
          </Link>
        </div>
      )}
      {state === "error" && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{message}</p>}
      {(state === "idle" || state === "error") && (
        <form onSubmit={onResend} className="space-y-3 pt-2">
          <label htmlFor="resend-email" className="block text-sm font-medium text-slate-800">Kirim ulang tautan verifikasi</label>
          <input id="resend-email" type="email" required value={resendEmail} onChange={(e) => setResendEmail(e.target.value)} placeholder="nama@toko.id" className="min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]" />
          <button type="submit" className="min-h-11 w-full rounded-full bg-[var(--color-brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)]">Kirim Ulang Tautan</button>
          {resendStatus && <p role="status" aria-live="polite" className="text-sm text-slate-700">{resendStatus}</p>}
        </form>
      )}
    </section>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthShell>
      <Suspense fallback={<p className="text-sm text-slate-700">Memuat halaman verifikasi...</p>}>
        <VerifyEmailContent />
      </Suspense>
    </AuthShell>
  );
}
