import Link from "next/link";

function LandingFooter() {
  return (
    <footer className="border-t border-[var(--color-border)] bg-white text-[var(--color-ink-muted)]">
      <div className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-3 px-6 py-5 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-bold text-[var(--color-brand)]">CekPotongan</span>
          <Link href="/panduan" className="hover:text-[var(--color-ink)] hover:underline">Panduan</Link>
          <Link href="/metodologi" className="hover:text-[var(--color-ink)] hover:underline">Metodologi</Link>
        </div>
        <span>Status MVP · Siap deploy, belum di-deploy publik</span>
      </div>
    </footer>
  );
}

export function ClosingCtaSection() {
  return (
    <>
      <section aria-labelledby="cta-penutup-judul" className="w-full overflow-hidden bg-[var(--color-ink)] px-6 py-20 text-white">
        <div className="mx-auto w-full max-w-[1040px]">
          <div className="relative py-12 text-center">
            <span aria-hidden="true" className="cp-cta-ring" />
            <span aria-hidden="true" className="cp-cta-ring cp-cta-ring-delayed" />
            <div className="relative z-10">
              <h2 id="cta-penutup-judul" className="text-3xl font-extrabold leading-[1.1] sm:text-[40px]">Cek laporan pertama Anda</h2>
              <p className="mx-auto mt-4 max-w-[56ch] text-base leading-relaxed text-white/90">
                Masih uji coba dengan data sintetis dan tarif ilustratif. Format laporan asli penjual belum diuji, dan kesulitan penjual memeriksa potongan masih berupa hipotesis riset sekunder. Bukan produk resmi marketplace mana pun.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link href="/register" className="inline-flex min-h-12 items-center rounded-full bg-[var(--color-accent-yellow)] px-7 text-sm font-extrabold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-accent-yellow-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  Buat akun
                </Link>
                <Link href="/metodologi" className="inline-flex min-h-12 items-center rounded-full border border-white/40 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  Baca metodologi &amp; batasan
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
      <LandingFooter />
    </>
  );
}
