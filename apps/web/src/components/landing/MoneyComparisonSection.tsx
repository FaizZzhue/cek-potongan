"use client";

import { useState } from "react";
import { useMotionPreference } from "@/components/MotionContext";
import { CountUp } from "@/components/react-bits/CountUp";
import { COMPARISON_SCENARIOS, type ComparisonScenario } from "./landing-data";

function ScenarioToggle({ mode, onChange }: { readonly mode: "charged" | "expected"; readonly onChange: (next: "charged" | "expected") => void }) {
  return (
    <fieldset className="mt-8 border-0 p-0">
      <legend className="sr-only">Pilih skenario perbandingan potongan</legend>
      <div className="flex flex-wrap gap-5">
        {(["charged", "expected"] as const).map((key) => {
          const option = COMPARISON_SCENARIOS[key];
          return (
            <label key={option.id} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-base font-semibold text-[var(--color-ink)]">
              <input type="radio" name="comparison-scenario" value={option.id} checked={mode === option.id} onChange={() => onChange(option.id)} className="h-4 w-4 accent-[var(--color-brand)]" />
              <span>{option.radioLabel}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function ComparisonBar({ scenario }: { readonly scenario: ComparisonScenario }) {
  const ariaSummary = `Proporsi Rp150.000 (${scenario.radioLabel}): diterima Rp${scenario.receivedRupiah.toLocaleString("id-ID")}, administrasi Rp${scenario.adminRupiah.toLocaleString("id-ID")}, proses Rp${scenario.processRupiah.toLocaleString("id-ID")}`;
  return (
    <>
      <div className="mt-4 flex h-16 w-full overflow-hidden rounded-[18px] sm:h-[72px]" role="img" aria-label={ariaSummary}>
        <span className="cp-bar-segment bg-[var(--color-brand)]" style={{ width: `${scenario.receivedPct}%` }} />
        <span className="cp-bar-segment bg-[var(--color-bar-admin)]" style={{ width: `${scenario.adminPct}%` }} />
        <span className="flex-1 bg-[var(--color-accent-yellow)]" />
      </div>
      <ul className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[var(--color-ink-muted)] tabular-nums">
        <li className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-xs bg-[var(--color-brand)]" aria-hidden="true" /><span>Diterima penjual</span></li>
        <li className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-xs bg-[var(--color-bar-admin)]" aria-hidden="true" /><span>Biaya administrasi</span></li>
        <li className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-xs bg-[var(--color-accent-yellow)]" aria-hidden="true" /><span>Biaya proses Rp1.250</span></li>
      </ul>
    </>
  );
}

export function MoneyComparisonSection() {
  const [mode, setMode] = useState<"charged" | "expected">("charged");
  const { isMotionDisabled } = useMotionPreference();
  const scenario = COMPARISON_SCENARIOS[mode];

  return (
    <section id="contoh-hitung" aria-labelledby="contoh-judul" className="w-full bg-white px-6 py-20 text-[var(--color-ink)]">
      <div className="mx-auto w-full max-w-[1040px]">
        <h2 id="contoh-judul" className="text-3xl font-extrabold leading-[1.1] sm:text-[40px]">Geser sudut pandangnya</h2>
        <p className="mt-2 max-w-[56ch] text-base text-[var(--color-ink-muted)]">Satu pesanan Rp150.000. Pilih untuk membandingkan. Tarif uji ilustratif.</p>
        <ScenarioToggle mode={mode} onChange={setMode} />
        <ComparisonBar scenario={scenario} />
        <p aria-live="polite" className={`cp-display mt-6 text-2xl font-extrabold tabular-nums sm:text-[32px] ${scenario.accentClass}`}>
          Administrasi Rp<CountUp to={scenario.adminRupiah} disabled={isMotionDisabled} />, Anda terima Rp<CountUp to={scenario.receivedRupiah} disabled={isMotionDisabled} />
        </p>
      </div>
    </section>
  );
}
