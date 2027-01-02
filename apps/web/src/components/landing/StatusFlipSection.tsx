"use client";

import { useState, type PointerEvent } from "react";
import { INITIAL_FLIP_STATE, onFlipClick, onFlipPointerEnter, onFlipPointerLeave } from "./flip-state";
import { STATUS_CARDS, type StatusCardItem } from "./landing-data";

function StatusFlipCard({ card }: { readonly card: StatusCardItem }) {
  const [state, setState] = useState(INITIAL_FLIP_STATE);
  const { isFlipped } = state;

  function handlePointerEnter(event: PointerEvent<HTMLButtonElement>) {
    setState((prev) => onFlipPointerEnter(prev, event.pointerType));
  }

  function handlePointerLeave(event: PointerEvent<HTMLButtonElement>) {
    setState((prev) => onFlipPointerLeave(prev, event.pointerType));
  }

  return (
    <button
      type="button"
      aria-pressed={isFlipped}
      data-flipped={isFlipped ? "true" : "false"}
      onClick={() => setState((prev) => onFlipClick(prev))}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      className="cp-flip-card block h-56 w-full cursor-pointer rounded-3xl text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-brand)]"
    >
      <span className="cp-flip-inner block">
        <span aria-hidden={isFlipped} className={`cp-flip-face flex flex-col justify-center gap-2 rounded-3xl p-6 ${card.frontBgClass}`}>
          <strong className="cp-display text-3xl font-extrabold">{card.title}</strong>
          <span className="text-sm text-white/90">Ketuk, klik, atau arahkan kursor</span>
        </span>
        <span aria-hidden={!isFlipped} className="cp-flip-face cp-flip-back flex flex-col justify-center gap-2 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-tint)] p-6 text-[var(--color-ink)]">
          <strong className="cp-display text-base font-extrabold text-[var(--color-brand)]">{card.title}</strong>
          <span className="text-base leading-relaxed sm:text-lg">{card.backDescription}</span>
        </span>
      </span>
    </button>
  );
}

export function StatusFlipSection() {
  return (
    <section aria-labelledby="status-judul" className="w-full bg-white px-6 py-20 text-[var(--color-ink)]">
      <div className="mx-auto w-full max-w-[1040px]">
        <h2 id="status-judul" className="text-3xl font-extrabold leading-[1.1] sm:text-[40px]">
          Balik kartunya
        </h2>
        <p className="mt-2 max-w-[56ch] text-base text-[var(--color-ink-muted)]">
          Setiap baris mendapat satu dari tiga status. Ketuk atau tekan tombol untuk membaca artinya.
        </p>

        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {STATUS_CARDS.map((card) => (
            <StatusFlipCard key={card.id} card={card} />
          ))}
        </div>
      </div>
    </section>
  );
}
