"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import Link from "next/link";
import { useRef } from "react";
import { useMotionPreference } from "@/components/MotionContext";
import { PublicHeader } from "@/components/PublicHeader";
import { HERO_CHIPS } from "./landing-data";

gsap.registerPlugin(SplitText, useGSAP);

function MagnifierIllustration() {
  return (
    <svg
      data-hero-lens="true"
      viewBox="0 0 300 300"
      width={280}
      height={280}
      role="img"
      aria-label="Kaca pembesar menampilkan contoh selisih Rp6.000"
      className="h-56 w-56 shrink-0 sm:h-72 sm:w-72"
    >
      <defs>
        <linearGradient id="heroLensGrad" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--color-lens-start)" />
          <stop offset="0.5" stopColor="var(--color-lens-mid)" />
          <stop offset="1" stopColor="var(--color-lens-end)" />
        </linearGradient>
      </defs>
      <path d="M190 190L260 260" stroke="url(#heroLensGrad)" strokeWidth="44" strokeLinecap="round" />
      <circle cx="128" cy="128" r="92" fill="var(--color-surface)" fillOpacity="0.94" stroke="url(#heroLensGrad)" strokeWidth="40" />
      <path d="M62 98A74 74 0 0 1 118 54" stroke="var(--color-surface)" strokeWidth="10" fill="none" strokeLinecap="round" />
      <text x="128" y="120" textAnchor="middle" fontSize="20" fill="var(--color-ink-muted)">Selisih</text>
      <text x="128" y="158" textAnchor="middle" fontSize="34" fontWeight="800" fill="var(--color-danger-rust)">Rp6.000</text>
    </svg>
  );
}

function HeroStage() {
  return (
    <div className="relative mx-auto mt-6 flex min-h-[320px] w-full max-w-[960px] flex-wrap items-center justify-center gap-3 sm:min-h-[340px]">
      <MagnifierIllustration />
      {HERO_CHIPS.map((chip) => (
        <div
          key={chip.id}
          data-hero-chip="true"
          className={`cp-hero-chip rounded-[18px] bg-white px-5 py-3.5 text-left text-[var(--color-ink)] ${chip.positionClass} ${chip.rotateClass}`}
        >
          <span className="block text-xs font-medium text-[var(--color-ink-muted)]">{chip.label}</span>
          <strong className="mt-0.5 block text-lg font-extrabold tabular-nums sm:text-xl">{chip.value}</strong>
        </div>
      ))}
    </div>
  );
}

function animateHeroElements(headingEl: HTMLHeadingElement | null) {
  if (headingEl) {
    const split = SplitText.create(headingEl, { type: "words", aria: "auto" });
    gsap.from(split.words, { y: 16, duration: 0.6, stagger: 0.045, ease: "power3.out", clearProps: "transform" });
  }
  gsap.utils.toArray<HTMLElement>("[data-hero-chip='true']").forEach((chip, index) => {
    gsap.to(chip, { y: -12, duration: 2.5, delay: index * 0.45, repeat: -1, yoyo: true, ease: "sine.inOut" });
  });
  gsap.to("[data-hero-lens='true']", { y: -10, duration: 2.8, repeat: -1, yoyo: true, ease: "sine.inOut" });
}

export function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { isMotionDisabled } = useMotionPreference();

  useGSAP(
    () => { if (!isMotionDisabled) animateHeroElements(headingRef.current); },
    { scope: sectionRef, dependencies: [isMotionDisabled], revertOnUpdate: true },
  );

  return (
    <section ref={sectionRef} className="bg-cp-hero-sky relative flex min-h-screen w-full flex-col justify-between overflow-x-clip px-4 pb-10 pt-4 text-white sm:px-6 sm:pb-12">
      <PublicHeader floating showMotionToggle={false} />
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center pt-12 text-center sm:pt-16">
        <h1 ref={headingRef} className="mx-auto max-w-[14ch] text-4xl font-extrabold leading-[1.06] text-white sm:text-6xl lg:text-[68px]">
          Sudah benarkah potongan pesanan Anda?
        </h1>
        <p className="mx-auto mt-5 max-w-[48ch] text-base text-white/95 sm:text-lg">
          Unggah laporan penghasilan. Lihat pesanan mana yang selisih, berapa, dan apa dasarnya.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link href="/register" className="inline-flex min-h-12 items-center rounded-full border-2 border-[var(--color-accent-yellow)] bg-[var(--color-accent-yellow)] px-6 text-sm font-extrabold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-accent-yellow-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            Cek laporan saya
          </Link>
          <a href="#contoh-hitung" className="inline-flex min-h-12 items-center rounded-full border-2 border-white bg-white px-6 text-sm font-extrabold text-[var(--color-brand)] transition-colors hover:bg-[var(--color-surface-tint)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            Lihat contoh
          </a>
        </div>
        <HeroStage />
        <p className="mt-4 text-sm font-medium text-[var(--color-ink)]">Contoh memakai data sintetis dan tarif ilustratif.</p>
      </div>
    </section>
  );
}
