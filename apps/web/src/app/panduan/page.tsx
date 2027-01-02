import Link from "next/link";
import { MotionToggleButton } from "@/components/MotionContext";
import { PublicHeader } from "@/components/PublicHeader";

export default function PanduanPage() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--color-surface-tint)]">
      <PublicHeader />

      <div className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-10 sm:px-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Panduan Penggunaan</h1>
          <p className="max-w-2xl text-sm text-[var(--color-ink-muted)]">
            Alur penggunaan CekPotongan berdasarkan implementasi aktual di repositori saat ini (MVP).
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          <article className="float-card rounded-2xl border border-[var(--color-border)] bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">1. Akun &amp; Verifikasi Email</h2>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              Daftar di halaman <Link href="/register" className="font-semibold text-[var(--color-brand)] underline">Daftar</Link>. Akun wajib menyelesaikan verifikasi email (dengan menekan tombol konfirmasi di halaman verifikasi) sebelum bisa masuk dan membuat sesi.
            </p>
          </article>

          <article className="float-card float-delay-1 rounded-2xl border border-[var(--color-border)] bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">2. Profil Toko &amp; SKU Diskon</h2>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              Setiap akun memiliki satu profil toko. Pilih platform, kategori, dan daftarkan kode SKU beserta tanggal aktif diskon 50%. Diskon hanya diperiksa untuk SKU terdaftar mulai tanggal aktif tersebut.
            </p>
          </article>

          <article className="float-card float-delay-2 rounded-2xl border border-[var(--color-border)] bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">3. Format Laporan yang Diterima</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--color-ink-muted)]">
              <li>Format <code className="rounded bg-slate-100 px-1">.xlsx</code> atau <code className="rounded bg-slate-100 px-1">.csv</code> (pemisah <code className="rounded bg-slate-100 px-1">,</code> atau <code className="rounded bg-slate-100 px-1">;</code>, angka format Indonesia seperti <code className="rounded bg-slate-100 px-1">-1.250</code>).</li>
              <li>Batas ukuran file maksimal <strong>10 MB</strong> (diperiksa sebelum seluruh isi dimuat ke memori, dilengkapi batas byte dekompresi untuk mencegah <em>zip-bomb</em>).</li>
              <li>Pada workbook Excel, parser membaca baris <code className="rounded bg-slate-100 px-1">Order</code> dari sheet berawalan <code className="rounded bg-slate-100 px-1">Penghasilan</code>.</li>
              <li>Jika nama kolom tidak dikenali, tersedia halaman pemetaan manual sebelum audit berjalan.</li>
            </ul>
          </article>

          <article className="float-card float-delay-3 rounded-2xl border border-[var(--color-border)] bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">4. Privasi Data Pembeli &amp; Hapus Data</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--color-ink-muted)]">
              <li>Parser menggunakan <em>allowlist</em> kolom: data pribadi pembeli (nama, telepon, alamat, username) tidak pernah disimpan ke database.</li>
              <li>Berkas unggahan sementara dihapus otomatis setelah pemrosesan selesai, dan dibersihkan berkala paling lama 24 jam (ambang pembersihan 23 jam).</li>
              <li>Unggahan dapat dihapus per berkas di dashboard, dan seluruh akun dapat dihapus permanen di <Link href="/settings" className="font-semibold text-[var(--color-brand)] underline">Pengaturan</Link> dengan konfirmasi kata sandi.</li>
            </ul>
          </article>
        </section>

        <section className="float-card rounded-2xl border border-[var(--color-border)] bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">5. Membaca Hasil Audit &amp; Ekspor</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[var(--color-ink-muted)]">
            <li><strong>Sesuai:</strong> potongan cocok dengan aturan tarif terbit pada tanggal pesanan.</li>
            <li><strong>Selisih:</strong> ada perbedaan nominal aktual terhadap nilai seharusnya. Pada komponen biaya, selisih positif berarti potongan berlebih; pada total penghasilan, nilai negatif berarti dana diterima kurang.</li>
            <li><strong>Tidak dapat dipastikan:</strong> aturan belum tersedia, golongan biaya belum jelas, kolom biaya tak dikenal, atau data tidak lengkap — tidak pernah dianggap sesuai.</li>
            <li><strong>Ekspor CSV &amp; PDF:</strong> CSV memakai UTF-8 BOM untuk Excel berbahasa Indonesia dan menetralkan awalan formula (<code className="rounded bg-slate-100 px-1">= + - @</code>). PDF menampilkan pemberitahuan dan mengarahkan ke CSV jika ada karakter non-Latin/emoji yang diganti <code className="rounded bg-slate-100 px-1">?</code>.</li>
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
