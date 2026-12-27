export function HeroBackdropIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 520"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[64%] w-full select-none"
    >
      {/* Awan lembut kiri & kanan */}
      <g fill="#ffffff" fillOpacity="0.9">
        <path d="M90 120h150a26 26 0 0 0 0-52 34 34 0 0 0-64-12 28 28 0 0 0-48 16 24 24 0 0 0-38 48Z" />
        <path d="M1140 135h165a24 24 0 0 0 0-48 32 32 0 0 0-58-14 26 26 0 0 0-46 14 22 22 0 0 0-61 48Z" />
        <path d="M260 210h95a16 16 0 0 0 0-32 22 22 0 0 0-40-8 16 16 0 0 0-55 40Z" fillOpacity="0.55" />
      </g>

      {/* Perbukitan belakang bernuansa teal/hijau */}
      <path d="M0 350 Q260 240 540 330 T1080 310 Q1280 265 1440 325 L1440 520 L0 520 Z" fill="#1d6f63" />
      <path d="M0 390 Q340 295 690 375 T1440 355 L1440 520 L0 520 Z" fill="#134e4a" />

      {/* Kiri: Toko UMK & tumpukan paket */}
      <g transform="translate(85 265)">
        <rect x="0" y="62" width="185" height="120" rx="8" fill="#fef3c7" />
        <path d="M-12 66 L14 22 H171 L197 66 Z" fill="#0f766e" />
        <rect x="18" y="88" width="54" height="54" rx="4" fill="#bae6fd" stroke="#0f172a" strokeWidth="3" />
        <rect x="92" y="96" width="66" height="86" rx="4" fill="#f59e0b" />
        <circle cx="146" cy="140" r="4" fill="#0f172a" />
        {/* Paket kiriman */}
        <rect x="195" y="128" width="58" height="52" rx="5" fill="#d97706" />
        <rect x="218" y="128" width="12" height="52" fill="#fde68a" />
        <rect x="208" y="86" width="44" height="42" rx="5" fill="#f59e0b" />
        <rect x="225" y="86" width="10" height="42" fill="#fef3c7" />
      </g>

      {/* Kanan: Meja admin keuangan & layar grafik */}
      <g transform="translate(1065 255)">
        <rect x="40" y="95" width="215" height="95" rx="8" fill="#e2e8f0" />
        <rect x="58" y="34" width="175" height="112" rx="10" fill="#0f172a" />
        <rect x="68" y="44" width="155" height="90" rx="6" fill="#ffffff" />
        {/* Bar grafik sederhana di layar */}
        <rect x="84" y="98" width="20" height="24" rx="3" fill="#93c5fd" />
        <rect x="114" y="78" width="20" height="44" rx="3" fill="#0f766e" />
        <rect x="144" y="88" width="20" height="34" rx="3" fill="#f59e0b" />
        <rect x="174" y="64" width="20" height="58" rx="3" fill="#14b8a6" />
        {/* Kartu struk mengambang */}
        <rect x="-12" y="76" width="66" height="82" rx="8" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
        <rect x="0" y="92" width="42" height="6" rx="3" fill="#0f766e" />
        <rect x="0" y="106" width="34" height="5" rx="2.5" fill="#94a3b8" />
        <rect x="0" y="118" width="40" height="5" rx="2.5" fill="#94a3b8" />
        <circle cx="38" cy="140" r="9" fill="#10b981" />
        <path d="M34 140 l3 3 5-6" stroke="#ffffff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Siluet foreground gelap di dasar hero */}
      <path d="M0 445 Q180 390 360 440 T720 450 T1080 430 Q1270 395 1440 440 L1440 520 L0 520 Z" fill="#0f2942" />
      <path d="M0 478 Q240 440 520 482 T1060 468 Q1280 445 1440 475 L1440 520 L0 520 Z" fill="#091a2b" />
    </svg>
  );
}

export function FeatureShopIllustration() {
  return (
    <svg aria-hidden="true" viewBox="0 0 360 210" className="h-full w-full rounded-xl">
      <rect width="360" height="210" fill="#d1fae5" />
      <path d="M0 155 Q110 125 220 150 T360 140 L360 210 L0 210 Z" fill="#6ee7b7" />
      <rect x="38" y="42" width="150" height="122" rx="12" fill="#ffffff" stroke="#a7f3d0" strokeWidth="2" />
      <rect x="56" y="60" width="84" height="10" rx="5" fill="#0f766e" />
      <rect x="56" y="82" width="114" height="22" rx="6" fill="#ecfdf5" />
      <rect x="64" y="90" width="52" height="6" rx="3" fill="#047857" />
      <rect x="134" y="88" width="28" height="10" rx="5" fill="#10b981" />
      <rect x="56" y="114" width="114" height="22" rx="6" fill="#ecfdf5" />
      <rect x="64" y="122" width="60" height="6" rx="3" fill="#047857" />
      <rect x="134" y="120" width="28" height="10" rx="5" fill="#10b981" />
      {/* Kotak SKU & tag diskon */}
      <rect x="215" y="76" width="96" height="88" rx="10" fill="#f59e0b" />
      <rect x="255" y="76" width="16" height="88" fill="#fef3c7" />
      <circle cx="298" cy="72" r="24" fill="#0f766e" />
      <path d="M289 72 l6 6 12-13" stroke="#ffffff" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FeatureAuditIllustration() {
  return (
    <svg aria-hidden="true" viewBox="0 0 360 210" className="h-full w-full rounded-xl">
      <rect width="360" height="210" fill="#dbeafe" />
      <path d="M0 155 Q120 130 240 155 T360 145 L360 210 L0 210 Z" fill="#93c5fd" />
      {/* Lembar spreadsheet */}
      <rect x="46" y="34" width="210" height="142" rx="12" fill="#ffffff" stroke="#bfdbfe" strokeWidth="2" />
      <rect x="46" y="34" width="210" height="28" rx="12" fill="#1e3a8a" />
      <rect x="64" y="45" width="70" height="6" rx="3" fill="#93c5fd" />
      <rect x="64" y="76" width="120" height="10" rx="5" fill="#e2e8f0" />
      <rect x="196" y="76" width="42" height="10" rx="5" fill="#10b981" />
      <rect x="64" y="100" width="120" height="10" rx="5" fill="#e2e8f0" />
      <rect x="196" y="100" width="42" height="10" rx="5" fill="#ef4444" />
      <rect x="64" y="124" width="120" height="10" rx="5" fill="#e2e8f0" />
      <rect x="196" y="124" width="42" height="10" rx="5" fill="#f59e0b" />
      <rect x="64" y="148" width="90" height="10" rx="5" fill="#e2e8f0" />
      {/* Kaca pembesar */}
      <circle cx="268" cy="116" r="32" fill="#ffffff" fillOpacity="0.88" stroke="#0f172a" strokeWidth="6" />
      <line x1="292" y1="140" x2="318" y2="166" stroke="#0f172a" strokeWidth="9" strokeLinecap="round" />
      <path d="M256 116 l8 8 15-16" stroke="#0f766e" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FeatureExportIllustration() {
  return (
    <svg aria-hidden="true" viewBox="0 0 360 210" className="h-full w-full rounded-xl">
      <rect width="360" height="210" fill="#ffedd5" />
      <path d="M0 158 Q130 132 250 158 T360 145 L360 210 L0 210 Z" fill="#fdba74" />
      {/* Dokumen CSV & PDF */}
      <rect x="62" y="38" width="116" height="134" rx="10" fill="#ffffff" stroke="#fed7aa" strokeWidth="2" />
      <rect x="78" y="56" width="48" height="14" rx="7" fill="#0f766e" />
      <rect x="78" y="84" width="84" height="8" rx="4" fill="#cbd5e1" />
      <rect x="78" y="102" width="72" height="8" rx="4" fill="#cbd5e1" />
      <rect x="78" y="120" width="80" height="8" rx="4" fill="#cbd5e1" />
      <rect x="78" y="138" width="56" height="8" rx="4" fill="#cbd5e1" />
      {/* Perisai privasi */}
      <path d="M248 44 L298 62 V108 C298 140 274 162 248 172 C222 162 198 140 198 108 V62 Z" fill="#0f766e" />
      <path d="M233 106 l11 11 21-23" stroke="#ffffff" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
