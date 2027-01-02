import { FAQ_CHAT_ITEMS } from "./landing-data";

export function FaqChatSection() {
  return (
    <section id="tanya-jawab" aria-labelledby="faq-judul" className="w-full bg-[var(--color-faq-cream)] px-6 py-20 text-[var(--color-ink)]">
      <div className="mx-auto w-full max-w-[1040px]">
        <h2 id="faq-judul" className="text-3xl font-extrabold leading-[1.1] sm:text-[40px]">
          Tanya saja
        </h2>

        <div className="mt-8 space-y-4">
          {FAQ_CHAT_ITEMS.map((item) => (
            <details key={item.question} className="cp-chat-details group">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-[22px_22px_22px_4px] bg-white px-5 py-3 text-base font-semibold text-[var(--color-ink)] shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]">
                <span className="text-xs text-[var(--color-brand)] transition-transform group-open:rotate-90" aria-hidden="true">▶</span>
                <span>{item.question}</span>
              </summary>
              <p className="cp-chat-answer ml-auto mt-2.5 w-fit max-w-2xl rounded-[22px_22px_4px_22px] bg-[var(--color-brand)] px-5 py-3 text-base leading-relaxed text-white">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
