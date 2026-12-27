import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { IllustrativeBanner } from "@/components/IllustrativeBanner";
import { NavbarActions } from "@/components/NavbarActions";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cek Potongan",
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
          <nav aria-label="Navigasi utama" className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3">
            <Link href="/" className="text-lg font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700">
              CekPotongan
            </Link>
            <NavbarActions />
          </nav>
        </header>
        <IllustrativeBanner />
        <main id="konten-utama" className="mx-auto max-w-4xl px-4 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
