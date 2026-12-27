"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getNavbarLinks } from "./navbar-links";

export function NavbarActions() {
  const pathname = usePathname();
  const router = useRouter();
  const [authState, setAuthState] = useState<"loading" | "authenticated" | "guest">("loading");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/auth/me", { credentials: "include" })
      .then((res) => { if (active) setAuthState(res.ok ? "authenticated" : "guest"); })
      .catch(() => { if (active) setAuthState("guest"); });
    return () => { active = false; };
  }, [pathname]);

  async function onLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/v1/auth/logout", { method: "POST", credentials: "include" });
      setAuthState("guest");
      router.push("/login");
    } finally {
      setLoggingOut(false);
    }
  }

  if (authState === "loading") {
    return <div className="h-11 w-32" aria-hidden="true" />;
  }

  const isAuthenticated = authState === "authenticated";
  const links = getNavbarLinks(isAuthenticated);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {links.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={
            item.emphasis === "primary"
              ? "inline-flex min-h-11 items-center rounded bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700"
              : "inline-flex min-h-11 items-center rounded px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-700"
          }
        >
          {item.label}
        </Link>
      ))}
      {isAuthenticated && (
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="inline-flex min-h-11 items-center rounded border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-700 disabled:opacity-60"
        >
          {loggingOut ? "Keluar..." : "Keluar"}
        </button>
      )}
    </div>
  );
}
