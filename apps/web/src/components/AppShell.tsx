"use client";

import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { fetchHealth, logoutUser } from "@/lib/api-client";

const SIDEBAR_ITEMS = [
  { href: "/dashboard", label: "Hasil audit", match: (p: string) => p === "/dashboard" || p.startsWith("/audits/") },
  { href: "/uploads/new", label: "Unggah laporan", match: (p: string) => p.startsWith("/uploads") },
  { href: "/dashboard#riwayat", label: "Riwayat", match: () => false },
  { href: "/shop", label: "Profil toko", match: (p: string) => p.startsWith("/shop") },
  { href: "/settings", label: "Pengaturan", match: (p: string) => p.startsWith("/settings") },
] as const;

export function AppShell({ children }: { readonly children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [illustrativeMode, setIllustrativeMode] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchHealth().then((res) => { if (active && res.ok && res.data?.illustrativeMode === true) setIllustrativeMode(true); });
    return () => { active = false; };
  }, []);

  async function onLogout() {
    setLoggingOut(true);
    try {
      await logoutUser();
      router.push("/login");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--color-surface-tint)] lg:flex-row">
      {/* Sidebar biru royal persis rancangan Dashboard */}
      <aside className="flex flex-col bg-[var(--color-brand)] text-white lg:w-60 lg:shrink-0">
        <div className="flex items-center justify-between px-5 py-4 lg:py-6">
          <Link href="/" className="text-lg font-extrabold tracking-tight text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            CekPotongan
          </Link>
          <button
            type="button"
            aria-label={mobileOpen ? "Tutup menu samping" : "Buka menu samping"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((o) => !o)}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>

        <nav aria-label="Navigasi dashboard" className={`${mobileOpen ? "flex" : "hidden"} flex-1 flex-col justify-between px-3 pb-5 lg:flex`}>
          <ul className="space-y-1">
            {SIDEBAR_ITEMS.map((item) => {
              const active = item.match(pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex min-h-11 items-center rounded-xl px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      active ? "bg-[var(--color-brand-active)] font-semibold text-white" : "text-blue-100 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-6 border-t border-white/15 pt-4">
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void onLogout()}
              className="flex min-h-11 w-full items-center gap-2 rounded-xl px-4 text-sm font-medium text-blue-100 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
            </button>
          </div>
        </nav>
      </aside>

      {/* Area kerja utama full-width tanpa animasi melayang */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col px-4 py-5 sm:px-8 sm:py-6">
        {illustrativeMode && (
          <div role="status" className="mb-5 rounded-xl bg-[var(--color-accent-yellow)] px-4 py-2.5 text-sm font-semibold text-slate-950">
            Tarif ilustratif: data uji, bukan tarif resmi
          </div>
        )}
        <div className="w-full flex-1">{children}</div>
      </div>
    </div>
  );
}
