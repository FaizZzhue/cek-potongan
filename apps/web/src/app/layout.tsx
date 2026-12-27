import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "CekPotongan — Audit Potongan Marketplace UMK",
  description: "Periksa potongan marketplace per pesanan terhadap aturan tarif bertanggal.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen antialiased">
        <a
          href="#konten-utama"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-white"
        >
          Loncat ke konten utama
        </a>
        <header className="border-b border-slate-200 bg-white">
          <nav aria-label="Navigasi utama" className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
            <Link href="/" className="text-lg font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700">
              CekPotongan
            </Link>
            <div className="flex items-center gap-3">
              <Link href="/login" className="inline-flex min-h-11 items-center rounded px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-700">
                Masuk
              </Link>
              <Link href="/register" className="inline-flex min-h-11 items-center rounded bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700">
                Daftar
              </Link>
            </div>
          </nav>
        </header>
        <main id="konten-utama" className="mx-auto max-w-4xl px-4 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
