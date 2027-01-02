"use client";

import { Pause, Play } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { readStoredMotionPaused, writeStoredMotionPaused } from "./motion-preference";

interface MotionContextValue {
  readonly paused: boolean;
  readonly reducedMotion: boolean;
  readonly isMotionDisabled: boolean;
  toggle(): void;
}

const MotionContext = createContext<MotionContextValue>({
  paused: false,
  reducedMotion: false,
  isMotionDisabled: false,
  toggle() {},
});

export function MotionProvider({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const initial = readStoredMotionPaused(window.localStorage);
    setPaused(initial);
    document.documentElement.dataset["motionPaused"] = initial ? "true" : "false";

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const toggle = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      writeStoredMotionPaused(window.localStorage, next);
      document.documentElement.dataset["motionPaused"] = next ? "true" : "false";
      return next;
    });
  }, []);

  const isMotionDisabled = paused || reducedMotion;
  return <MotionContext.Provider value={{ paused, reducedMotion, isMotionDisabled, toggle }}>{children}</MotionContext.Provider>;
}

export function useMotionPreference(): MotionContextValue {
  return useContext(MotionContext);
}

export function MotionToggleButton({ className = "" }: { readonly className?: string }) {
  const { paused, reducedMotion, toggle } = useContext(MotionContext);
  const label = paused ? "Lanjutkan animasi" : reducedMotion ? "Animasi dikurangi sistem" : "Jeda animasi";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={paused}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-white px-4 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${className}`}
    >
      {paused ? <Play className="h-3.5 w-3.5 text-[var(--color-brand)]" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5 text-[var(--color-brand)]" aria-hidden="true" />}
      <span>{label}</span>
    </button>
  );
}
