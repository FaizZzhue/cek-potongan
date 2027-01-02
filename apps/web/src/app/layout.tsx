import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { MotionProvider } from "@/components/MotionContext";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Cek Potongan",
  description: "Unggah laporan penghasilan. Lihat pesanan mana yang selisih, berapa, dan apa dasarnya.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${inter.variable}`}>
      <body className="flex min-h-screen flex-col antialiased">
        <MotionProvider>
          <a
            href="#konten-utama"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Loncat ke konten utama
          </a>
          <main id="konten-utama" className="flex w-full flex-1 flex-col">
            {children}
          </main>
        </MotionProvider>
      </body>
    </html>
  );
}
