import { AlertTriangle, ArrowRight, CheckCircle2, Download, FileCheck2, ShieldCheck, SlidersHorizontal, Upload } from "lucide-react";
import Link from "next/link";
import { FeatureAuditIllustration, FeatureExportIllustration, FeatureShopIllustration, HeroBackdropIllustration } from "@/components/landing/LandingIllustrations";

const PRODUCT_GUARANTEES = [
  "Tanpa Login Marketplace",
  "Data Pembeli Dibuang Otomatis",
  "Aturan Tarif Terkunci Versi",
  "Data Sintetis & Tarif Ilustratif",
] as const;

export default function HomePage() {
  return (
    <div data-full-bleed="true" data-hide-header="true" className="w-full bg-white">
      {/* Hero full-width & min-h-screen dengan floating white pill navbar di dalam langit biru (persis struktur Gambar 3) */}
      <section className="bg-hero-sky relative flex min-h-screen w-full flex-col justify-between overflow-hidden px-4 pt-5 text-white sm:px-8 sm:pt-7">
        {/* Floating White Pill Navbar */}
        <nav
          aria-label="Navigasi landing page"
          className="relative z-20 mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 rounded-full bg-white px-5 py-2.5 text-slate-900 shadow-md"
        >
          <Link href="/" className="inline-flex items-center gap-2 text-base font-bold tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-700 text-white">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>CekPotongan</span>
          </Link>

          <div className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#fitur-utama-judul" className="transition-colors hover:text-slate-900">Fitur</a>
            <a href="#catatan-jujur-judul" className="transition-colors hover:text-slate-900">Transparansi</a>
            <Link href="/login" className="transition-colors hover:text-slate-900">Masuk</Link>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/login" className="inline-flex min-h-10 items-center rounded-full px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 md:hidden">
              Masuk
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-10 items-center rounded-full bg-slate-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              Mulai Uji Akun
            </Link>
          </div>
        </nav>

        {/* Teks Hero Terpusat */}
        <div className="relative z-20 mx-auto mt-8 flex w-full max-w-3xl flex-col items-center text-center sm:mt-10">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-medium text-white ring-1 ring-white/30">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>MVP — Siap deploy, belum di-deploy publik · Data sintetis &amp; tarif ilustratif</span>
          </p>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-tight">
            Audit Potongan Marketplace Lebih Jelas &amp; Terukur
          </h1>

          <p className="mt-3 max-w-xl text-sm text-blue-50 sm:text-base">
            Berdasarkan hipotesis awal yang belum divalidasi dengan penjual asli, pencocokan potongan dan diskon biaya layanan 50% secara manual per pesanan rentan terlewat. CekPotongan membantu memeriksanya terhadap aturan bertanggal.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/register"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-sky-200 px-6 text-sm font-semibold text-slate-900 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>Mulai Uji Akun</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-full border border-white/50 bg-slate-900/20 px-6 text-sm font-semibold text-white transition-colors hover:bg-slate-900/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Masuk ke Dashboard
            </Link>
          </div>
        </div>

        {/* Ilustrasi latar belakang penuh di separuh bawah hero */}
        <HeroBackdropIllustration />

        {/* Bingkai mockup ponsel ber-Dynamic Island di tengah bawah hero */}
        <div className="relative z-20 mx-auto mt-10 w-full max-w-[330px] rounded-t-[2.25rem] border-x-[8px] border-t-[8px] border-slate-950 bg-white px-4 pb-6 pt-3 text-left text-slate-900 shadow-2xl">
          <div className="mb-3 flex items-center justify-between px-1 text-[10px] font-semibold text-slate-600" aria-hidden="true">
            <span>9:41</span>
            <span className="h-4 w-20 rounded-full bg-slate-950" />
            <span>5G</span>
          </div>

          <div className="bg-hero-sky rounded-2xl p-3.5 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-blue-100">Contoh Tampilan (Data Sintetis)</p>
                <p className="text-sm font-bold">Toko Busana UMK</p>
              </div>
              <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-bold text-slate-900">Ilustratif</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-slate-900">
              <div className="rounded-xl bg-white/95 p-2">
                <p className="text-[10px] text-slate-500">Status Sesuai</p>
                <p className="text-xs font-bold text-teal-800">Cocok Tarif</p>
              </div>
              <div className="rounded-xl bg-white/95 p-2">
                <p className="text-[10px] text-slate-500">Deteksi Selisih</p>
                <p className="text-xs font-bold text-red-800">Ada Alasan</p>
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <p className="text-[11px] font-semibold text-slate-500">Alur Pemeriksaan</p>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="flex items-center gap-2 font-medium text-slate-800">
                <SlidersHorizontal className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                Profil Toko &amp; SKU Diskon 50%
              </span>
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="flex items-center gap-2 font-medium text-slate-800">
                <Upload className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                Unggah .xlsx / .csv (Maks. 10 MB)
              </span>
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="flex items-center gap-2 font-medium text-slate-800">
                <Download className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                Ekspor CSV &amp; PDF Siap Klarifikasi
              </span>
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      {/* Baris prinsip produk (full-width, menggantikan logo mitra palsu) */}
      <section aria-label="Prinsip keamanan dan transparansi" className="w-full border-b border-slate-200 bg-white py-6">
        <ul className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-4 text-sm font-semibold text-slate-400 sm:px-6">
          {PRODUCT_GUARANTEES.map((item) => (
            <li key={item} className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 3 Kartu Fitur Pastel dengan Ilustrasi Penuh (persis struktur bawah Gambar 3) */}
      <div className="mx-auto w-full max-w-6xl space-y-14 px-4 py-14 sm:px-6 lg:px-8">
        <section aria-labelledby="fitur-utama-judul" className="space-y-8">
          <div className="text-center">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-medium text-slate-600">
              <span>Audit Potongan per Pesanan</span>
            </p>
            <h2 id="fitur-utama-judul" className="mx-auto mt-3 max-w-xl text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Fitur Utama untuk Memeriksa Potongan Toko Anda
            </h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-3">
            <article className="flex flex-col rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="aspect-[16/10] w-full overflow-hidden rounded-xl">
                <FeatureShopIllustration />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">Profil Toko &amp; Diskon 50%</h3>
              <p className="mt-1.5 text-sm text-slate-700">
                Kelola platform, kategori, dan tanggal aktif setiap SKU diskon. Snapshot konfigurasi disimpan per audit agar hasil historis bisa diulang.
              </p>
            </article>

            <article className="flex flex-col rounded-2xl border border-sky-200 bg-sky-50 p-4">
              <div className="aspect-[16/10] w-full overflow-hidden rounded-xl">
                <FeatureAuditIllustration />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">Audit Otomatis &amp; Transparan</h3>
              <p className="mt-1.5 text-sm text-slate-700">
                Worker mem-parse .xlsx/.csv, membuang data pribadi pembeli, menghitung selisih dalam rupiah bulat, dan menandai kolom tak dikenal sebagai tidak dapat dipastikan.
              </p>
            </article>

            <article className="flex flex-col rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <div className="aspect-[16/10] w-full overflow-hidden rounded-xl">
                <FeatureExportIllustration />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">Ekspor &amp; Kontrol Data Penuh</h3>
              <p className="mt-1.5 text-sm text-slate-700">
                Unduh daftar selisih beserta alasan dan versi aturan dalam format CSV atau PDF, serta hapus unggahan maupun seluruh akun kapan saja.
              </p>
            </article>
          </div>
        </section>

        {/* Catatan Transparansi & Batasan MVP */}
        <section aria-labelledby="catatan-jujur-judul" className="rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-8">
          <h2 id="catatan-jujur-judul" className="text-base font-semibold text-slate-900">Catatan Transparansi &amp; Batasan MVP</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
            <li>Bukan produk resmi Shopee atau marketplace mana pun, dan tidak meminta kredensial akun marketplace Anda.</li>
            <li>Masih berstatus MVP (siap deploy lewat Docker Compose, belum di-deploy publik) dan belum divalidasi dengan laporan penghasilan asli penjual.</li>
            <li>Pengujian dilakukan terhadap data sintetis dan kunci jawaban buatan sendiri dengan tarif contoh yang bersifat ilustratif.</li>
            <li>Tanpa aturan atau data lengkap, hasil pemeriksaan ditandai <code className="rounded bg-slate-200 px-1">tidak_dapat_dipastikan</code>, tidak pernah dianggap sesuai.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
