"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useRef } from "react";
import { useMotionPreference } from "@/components/MotionContext";
import { WORKFLOW_STEPS } from "./landing-data";

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin, useGSAP);

function StepsGrid() {
  return (
    <ol className="grid gap-8 sm:grid-cols-3">
      {WORKFLOW_STEPS.map((step) => (
        <li key={step.stepNumber} className="text-center">
          <div className="mx-auto mb-4 grid h-[72px] w-[72px] place-items-center rounded-full bg-[var(--color-accent-yellow)] text-[28px] font-extrabold text-[var(--color-ink)]">
            {step.stepNumber}
          </div>
          <h3 className="text-xl font-extrabold text-white">{step.title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-white/90 sm:text-base">{step.description}</p>
        </li>
      ))}
    </ol>
  );
}

export function StepsPathSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const { isMotionDisabled } = useMotionPreference();

  useGSAP(
    () => {
      if (isMotionDisabled || !pathRef.current || !sectionRef.current) return;
      gsap.fromTo(
        pathRef.current,
        { drawSVG: "0%" },
        { drawSVG: "100%", ease: "none", scrollTrigger: { trigger: sectionRef.current, start: "top 80%", end: "center 45%", scrub: 0.4 } },
      );
    },
    { scope: sectionRef, dependencies: [isMotionDisabled], revertOnUpdate: true },
  );

  return (
    <section ref={sectionRef} id="cara-kerja" aria-labelledby="cara-kerja-judul" className="w-full bg-[var(--color-brand)] px-6 py-20 text-white">
      <div className="mx-auto w-full max-w-[1040px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="cara-kerja-judul" className="text-3xl font-extrabold leading-[1.1] sm:text-[40px]">Tiga langkah, satu jalur</h2>
          <Link href="/panduan" className="inline-flex min-h-11 items-center text-sm font-semibold text-white underline decoration-white/60 underline-offset-4 hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            Baca panduan lengkap
          </Link>
        </div>
        <svg viewBox="0 0 1000 90" width="100%" aria-hidden="true" className="my-6 block text-white">
          <path ref={pathRef} d="M20 60C200 -20 330 100 500 45S800 -10 980 40" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        </svg>
        <StepsGrid />
      </div>
    </section>
  );
}
