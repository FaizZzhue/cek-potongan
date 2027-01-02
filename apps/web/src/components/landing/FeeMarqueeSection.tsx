import { FEE_MARQUEE_ITEMS } from "./landing-data";

export function FeeMarqueeSection() {
  return (
    <div className="w-full overflow-hidden bg-[var(--color-accent-yellow)] py-4 text-[var(--color-ink)]">
      <p className="sr-only">Komponen biaya yang diperiksa: {FEE_MARQUEE_ITEMS.join(", ")}.</p>
      <div aria-hidden="true" className="cp-marquee-track text-lg font-extrabold sm:text-[22px]">
        {[0, 1].map((dupIndex) => (
          <div key={dupIndex} className="flex items-center gap-7">
            {FEE_MARQUEE_ITEMS.map((item) => (
              <span key={`${dupIndex}-${item}`} className="inline-flex items-center gap-7 whitespace-nowrap">
                <span>{item}</span>
                <i className="cp-marquee-dot" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
