"use client";

/**
 * Adapted from React Bits CountUp (https://reactbits.dev/text-animations/count-up).
 * Original work copyright (c) React Bits contributors — MIT + Commons Clause.
 * Enhanced for SSR completeness (renders final formatted value immediately on server),
 * dynamic target switching, and global motion-pause / prefers-reduced-motion compliance.
 */

import { useInView, useMotionValue, useSpring } from "motion/react";
import { useEffect, useRef } from "react";
import { formatIndonesianInteger } from "@/components/landing/landing-data";

export interface CountUpProps {
  readonly to: number;
  readonly duration?: number;
  readonly separator?: string;
  readonly disabled?: boolean;
  readonly className?: string;
}

export function CountUp({ to, duration = 0.65, separator = ".", disabled = false, className = "" }: CountUpProps) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const initialFormattedRef = useRef<string>(formatIndonesianInteger(to, separator));
  const prevTargetRef = useRef<number>(to);
  const isInView = useInView(spanRef, { once: true, margin: "0px" });
  const motionValue = useMotionValue(to);

  const damping = 20 + 40 * (1 / duration);
  const stiffness = 100 * (1 / duration);
  const springValue = useSpring(motionValue, { damping, stiffness });

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;
    if (disabled) {
      motionValue.jump(to);
      el.textContent = formatIndonesianInteger(to, separator);
      prevTargetRef.current = to;
      return;
    }

    if (!isInView) return;
    if (prevTargetRef.current !== to) {
      motionValue.jump(prevTargetRef.current);
      motionValue.set(to);
      prevTargetRef.current = to;
    }
  }, [disabled, isInView, motionValue, separator, to]);

  useEffect(() => {
    if (disabled) return;
    return springValue.on("change", (latest) => {
      if (spanRef.current) {
        spanRef.current.textContent = formatIndonesianInteger(latest, separator);
      }
    });
  }, [disabled, separator, springValue]);

  return (
    <span ref={spanRef} className={className}>
      {initialFormattedRef.current}
    </span>
  );
}
