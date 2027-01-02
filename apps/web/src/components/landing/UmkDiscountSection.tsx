import { ScrollStack, ScrollStackItem } from "@/components/react-bits/ScrollStack";
import { UMK_STACK_CARDS } from "./landing-data";

export function UmkDiscountSection() {
  return (
    <section id="diskon-umk" aria-labelledby="diskon-judul" className="w-full bg-[var(--color-surface-tint)] px-6 py-20 text-[var(--color-ink)]">
      <div className="mx-auto w-full max-w-[1040px]">
        <h2 id="diskon-judul" className="text-3xl font-extrabold leading-[1.1] sm:text-[40px]">
          Diskon 50% untuk UMK
        </h2>
        <p className="mt-2 max-w-[56ch] text-base text-[var(--color-ink-muted)]">
          Ringkasan dari pemberitaan (Permen UMKM No. 3/2026), berlaku sejak 25 Oktober 2026. Cek teks resminya sebelum mengambil keputusan.
        </p>

        <ScrollStack className="mt-9">
          {UMK_STACK_CARDS.map((card) => (
            <ScrollStackItem
              key={card.id}
              stickyTopPx={card.stickyTopPx}
              className={`${card.surfaceClass} ${card.rotateClass}`}
            >
              <h3 className="text-2xl font-extrabold sm:text-[30px]">{card.title}</h3>
              <p className="mt-2 max-w-[54ch] text-base leading-relaxed sm:text-lg">{card.body}</p>
            </ScrollStackItem>
          ))}
        </ScrollStack>
      </div>
    </section>
  );
}
