import Link from "next/link";
import type { ReactNode } from "react";
import { MotionToggleButton } from "./MotionContext";
import { PublicHeader } from "./PublicHeader";

export function AuthShell({ children }: { readonly children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[var(--color-surface-tint)]">
      <PublicHeader />

      {/* Hiasan melayang lembut di latar belakang (formulir & tombol tetap diam) */}
      <div aria-hidden="true" className="float-ornament pointer-events-none fixed left-8 top-32 hidden h-16 w-16 rounded-2xl border border-white/80 bg-white/70 shadow-xs lg:block" />
      <div aria-hidden="true" className="float-ornament float-delay-2 pointer-events-none fixed right-10 top-44 hidden h-12 w-12 rounded-full bg-[var(--color-accent-yellow)]/60 lg:block" />

      <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        {children}
      </div>

      <footer className="border-t border-[var(--color-border)] bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-600 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/" className="font-bold text-[var(--color-brand)]">CekPotongan</Link>
            <Link href="/panduan" className="hover:underline">Panduan</Link>
            <Link href="/metodologi" className="hover:underline">Metodologi</Link>
          </div>
          <MotionToggleButton />
        </div>
      </footer>
    </div>
  );
}
