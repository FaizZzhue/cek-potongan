import { FileCheck2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { IllustrativeBanner } from "@/components/IllustrativeBanner";
import { NavbarActions } from "@/components/NavbarActions";
import "./globals.css";

export const metadata: Metadata = {
  title: "CekPotongan — Audit Potongan Marketplace",
  description: "Periksa potongan marketplace per pesanan terhadap aturan tarif bertanggal.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="flex min-h-screen flex-col antialiased">
        <a
          href="#konten-utama"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-white"
        >
          Loncat ke konten utama
        </a>
        <header className="border-b border-slate-200 bg-white has-[~main_[data-hide-header=true]]:hidden">
          <nav aria-label="Navigasi utama" className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
            <Link href="/" className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
              <FileCheck2 className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <span>CekPotongan</span>
            </Link>
            <NavbarActions />
          </nav>
        </header>
        <IllustrativeBanner />
        <main id="konten-utama" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 has-[[data-full-bleed=true]]:max-w-none has-[[data-full-bleed=true]]:p-0">
          {children}
        </main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
            <span>CekPotongan (MVP) — Bukan produk resmi Shopee atau marketplace mana pun.</span>
            <span>Data pribadi pembeli dibuang otomatis saat unggah.</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
