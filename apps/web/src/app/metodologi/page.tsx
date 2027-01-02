import Link from "next/link";
import { MotionToggleButton } from "@/components/MotionContext";
import { PublicHeader } from "@/components/PublicHeader";

export default function MetodologiPage() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--color-surface-tint)]">
      <PublicHeader />

      <div className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-10 sm:px-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Metodologi &amp; Transparansi</h1>
          <p className="max-w-2xl text-sm text-[var(--color-ink-muted)]">
            Penjelasan mengenai sumber riset, cara kerja mesin audit deterministik, pengujian, serta batasan proyek ini.
          </p>
        </header>

        <section className="float-card rounded-2xl border border-[var(--color-border)] bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">Metode Riset</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Proyek ini berbasis riset sekunder, yaitu pemberitaan tentang Permen UMKM No. 3/2026 dan kebijakan biaya marketplace 2025–2026. Tidak ada wawancara, survei, atau observasi pengguna. Kesulitan penjual memeriksa potongan masih hipotesis.
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[var(--color-ink-muted)]">
            <li>
              Permen UMKM 3/2026 (teks resmi, belum dibaca pasal per pasal):{" "}
              <a href="https://peraturan.bpk.go.id/Details/357831/permen-umkm-no-3-tahun-2026-pelindungan-dan-peningkatan-daya-saing-usaha-mikro-d" target="_blank" rel="noreferrer" className="break-all font-medium text-[var(--color-brand)] underline">
                peraturan.bpk.go.id
              </a>
            </li>
            <li>
              Berita diskon 50%:{" "}
              <a href="https://www.antaranews.com/berita/5792173/umkm-dapat-potongan-biaya-marketplace-50-persen-mulai-25-oktober" target="_blank" rel="noreferrer" className="break-all font-medium text-[var(--color-brand)] underline">
                ANTARA News
              </a>
            </li>
            <li>
              Berita keluhan penjual:{" "}
              <a href="https://katadata.co.id/digital/e-commerce/6a0448d937533/biaya-di-marketplace-bisa-tembus-30-seller-umkm-keluhkan-margin-kian-tipis" target="_blank" rel="noreferrer" className="break-all font-medium text-[var(--color-brand)] underline">
                Katadata
              </a>
            </li>
          </ul>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <article className="float-card float-delay-1 rounded-2xl border border-[var(--color-border)] bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">Mesin Audit Deterministik</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[var(--color-ink-muted)]">
              <li>Seluruh logika hitung berada di fungsi murni (<code className="rounded bg-slate-100 px-1">packages/audit-engine</code>) tanpa AI dan tanpa akses jaringan.</li>
              <li>Nilai uang disimpan sebagai bilangan bulat rupiah.</li>
              <li>Tarif dipilih berdasarkan platform, kategori, jenis biaya, dan tanggal berlaku (<code className="rounded bg-slate-100 px-1">valid_from</code>–<code className="rounded bg-slate-100 px-1">valid_to</code>).</li>
              <li>Jika ditemukan kolom biaya tak dikenal pada pesanan, total penghasilan memperhitungkan nilai bertanda tersebut dan tidak ditandai selisih bila cocok; jika tidak cocok atau sel bukan angka, status menjadi <code className="rounded bg-slate-100 px-1">tidak_dapat_dipastikan</code>.</li>
            </ul>
          </article>

          <article className="float-card float-delay-2 rounded-2xl border border-[var(--color-border)] bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">Ketertelusuran &amp; Penguncian Versi</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[var(--color-ink-muted)]">
              <li>Aturan tarif yang sudah terbit dikunci dengan trigger PostgreSQL sehingga tidak dapat diubah atau dihapus.</li>
              <li>Setiap run audit menyimpan salinan konfigurasi SKU diskon di <code className="rounded bg-slate-100 px-1">audit_runs.config_snapshot</code> agar hasil audit historis tetap dapat diulang meskipun profil toko diubah kemudian.</li>
              <li>Tarif ilustratif hanya diizinkan saat <code className="rounded bg-slate-100 px-1">ALLOW_ILLUSTRATIVE_RULES=true</code> (default <code className="rounded bg-slate-100 px-1">false</code>) dan selalu diberi label jelas.</li>
            </ul>
          </article>
        </section>

        <section className="float-card float-delay-3 rounded-2xl border border-[var(--color-border)] bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">Cakupan Pengujian &amp; Batasan Saat Ini</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[var(--color-ink-muted)]">
            <li>Teruji otomatis di GitHub Actions (lint, typecheck, build, serta seluruh rangkaian tes unit, integrasi PostgreSQL 16, dan uji asap dua proses HTTP).</li>
            <li>Hasil mesin audit cocok <strong>606/606 baris</strong> terhadap data sintetis (<code className="rounded bg-slate-100 px-1">Income_sintetis_shopee.xlsx</code>) dan kunci jawaban buatan sendiri (<code className="rounded bg-slate-100 px-1">kunci_jawaban.csv</code>).</li>
            <li><strong>Batasan utama:</strong> Belum divalidasi dengan berkas laporan penghasilan asli penjual; keberadaan kolom SKU dan jumlah barang serta acuan tanggal tarif (tanggal pesan vs tanggal cair) masih merupakan asumsi.</li>
            <li>Status saat ini: siap deploy lewat Docker Compose (terverifikasi lokal), belum di-deploy ke domain publik.</li>
          </ul>
        </section>
      </div>

      <footer className="border-t border-[var(--color-border)] bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-600 sm:px-6">
          <Link href="/" className="font-semibold text-[var(--color-brand)] hover:underline">Kembali ke Beranda</Link>
          <MotionToggleButton />
        </div>
      </footer>
    </div>
  );
}
