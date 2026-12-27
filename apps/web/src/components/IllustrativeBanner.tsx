"use client";

import { useEffect, useState } from "react";

export function IllustrativeBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/health")
      .then((res) => (res.ok ? (res.json() as Promise<{ illustrativeMode?: boolean }>) : null))
      .then((data) => { if (active && data?.illustrativeMode === true) setVisible(true); })
      .catch(() => { /* ignore transient network error */ });
    return () => { active = false; };
  }, []);

  if (!visible) return null;

  return (
    <div role="status" className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm text-amber-950">
      <strong className="font-semibold">Mode Demo — Tarif Ilustratif Aktif:</strong>{" "}
      Hasil audit menggunakan tarif contoh/ilustratif, bukan tarif resmi produksi.
    </div>
  );
}
