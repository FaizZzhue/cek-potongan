"use client";

/**
 * Adapted from React Bits ScrollStack (https://reactbits.dev/components/scroll-stack).
 * Original work copyright (c) React Bits contributors — MIT + Commons Clause.
 * Implemented without Lenis scroll-hijacking: preserves native mobile/desktop scroll via
 * CSS position: sticky paired with GSAP ScrollTrigger depth scaling, and reverts cleanly
 * when reduced-motion or global pause is active.
 */

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, type ReactNode } from "react";
import { useMotionPreference } from "@/components/MotionContext";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export interface ScrollStackProps {
  readonly children: ReactNode;
  readonly className?: string;
}

export interface ScrollStackItemProps {
  readonly children: ReactNode;
  readonly stickyTopPx: number;
  readonly className?: string;
}

export function ScrollStackItem({ children, stickyTopPx, className = "" }: ScrollStackItemProps) {
  return (
    <article
      data-stack-card="true"
      style={{ top: `${stickyTopPx}px` }}
      className={`cp-stack-card sticky mb-7 min-h-44 rounded-[28px] p-7 sm:p-10 ${className}`}
    >
      {children}
    </article>
  );
}

export function ScrollStack({ children, className = "" }: ScrollStackProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isMotionDisabled } = useMotionPreference();

  useGSAP(
    () => {
      if (isMotionDisabled || !containerRef.current) return;
      const cards = gsap.utils.toArray<HTMLElement>("[data-stack-card='true']", containerRef.current);
      cards.forEach((card, index) => {
        if (index === cards.length - 1) return;
        const nextCard = cards[index + 1];
        if (!nextCard) return;
        gsap.to(card, {
          scale: 0.96 - (cards.length - 2 - index) * 0.015,
          ease: "none",
          scrollTrigger: {
            trigger: nextCard,
            start: "top 75%",
            end: "top 25%",
            scrub: true,
          },
        });
      });
    },
    { scope: containerRef, dependencies: [isMotionDisabled], revertOnUpdate: true },
  );

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {children}
    </div>
  );
}
