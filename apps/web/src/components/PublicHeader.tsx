"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchCurrentSession } from "@/lib/api-client";
import { MotionToggleButton } from "./MotionContext";

const PUBLIC_NAV_ITEMS = [
  { href: "/#diskon-umk", label: "Diskon UMK" },
  { href: "/#cara-kerja", label: "Cara kerja" },
  { href: "/#tanya-jawab", label: "Tanya jawab" },
  { href: "/panduan", label: "Panduan" },
  { href: "/metodologi", label: "Metodologi" },
] as const;

interface PublicHeaderProps {
  readonly floating?: boolean;
  readonly showMotionToggle?: boolean;
}

export function PublicHeader({ floating = false, showMotionToggle = true }: PublicHeaderProps) {
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchCurrentSession().then((res) => { if (active) setIsAuthenticated(res.ok); });
    return () => { active = false; };
  }, [pathname]);

  const wrapperClass = floating
    ? "relative z-20 mx-auto w-full max-w-5xl"
    : "mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6";

  return (
    <div className={wrapperClass}>
      <nav
        aria-label="Navigasi utama"
        className="flex flex-wrap items-center justify-between gap-3 rounded-full border border-[var(--color-border)] bg-white px-5 py-2 text-[var(--color-ink)] shadow-xs"
      >
        <Link
          href="/"
          className="cp-display text-lg font-extrabold text-[var(--color-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
        >
          CekPotongan
        </Link>

        <div className="hidden items-center gap-5 text-sm font-semibold text-[var(--color-ink)] md:flex">
          {PUBLIC_NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-md px-1.5 py-1 transition-colors hover:text-[var(--color-brand)] ${pathname === item.href ? "text-[var(--color-brand)]" : ""}`}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {showMotionToggle && (
            <div className="hidden sm:block">
              <MotionToggleButton />
            </div>
          )}
          <Link
            href={isAuthenticated ? "/dashboard" : "/login"}
            className="inline-flex min-h-11 items-center rounded-full bg-[var(--color-brand)] px-6 text-sm font-extrabold text-white transition-colors hover:bg-[var(--color-brand-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
          >
            {isAuthenticated ? "Dashboard" : "Masuk"}
          </Link>
          <button
            type="button"
            aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[var(--color-border)] text-[var(--color-ink)] hover:bg-slate-50 md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="mt-2 rounded-2xl border border-[var(--color-border)] bg-white p-4 shadow-md md:hidden">
          <ul className="space-y-1 text-sm font-semibold text-[var(--color-ink)]">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2.5 hover:bg-[var(--color-surface-tint)]"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          {showMotionToggle && (
            <div className="mt-3 border-t border-[var(--color-border)] pt-3 sm:hidden">
              <MotionToggleButton className="w-full justify-center" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
