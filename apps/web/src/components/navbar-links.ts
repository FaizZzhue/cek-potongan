export interface NavLinkItem {
  readonly href: string;
  readonly label: string;
  readonly emphasis?: "primary";
}

export function getNavbarLinks(isAuthenticated: boolean): readonly NavLinkItem[] {
  if (!isAuthenticated) {
    return [
      { href: "/login", label: "Masuk" },
      { href: "/register", label: "Daftar", emphasis: "primary" },
    ];
  }
  return [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/shop", label: "Profil Toko" },
    { href: "/uploads/new", label: "Unggah" },
    { href: "/settings", label: "Pengaturan" },
  ];
}
