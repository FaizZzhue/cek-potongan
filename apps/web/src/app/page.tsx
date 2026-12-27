import Link from "next/link";

export default function HomePage() {
  return (
    <div className="space-y-6">
      <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
        <p className="inline-block rounded border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-950">
          MVP — Siap deploy, belum di-deploy publik • Data sintetis &amp; tarif ilustratif
        </p>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Audit Potongan Marketplace per Pesanan untuk Penjual UMK
        </h1>
        <p className="max-w-2xl text-base text-slate-700">
          Berdasarkan hipotesis awal yang belum divalidasi dengan penjual asli, pencocokan potongan marketplace dan diskon biaya layanan 50% untuk SKU terdaftar secara manual per pesanan berpotensi menyita waktu dan rentan terlewat. CekPotongan membantu memeriksa setiap baris laporan terhadap aturan tarif bertanggal.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/register" className="inline-flex min-h-11 items-center rounded bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700">
            Buat Akun
          </Link>
          <Link href="/login" className="inline-flex min-h-11 items-center rounded border border-slate-300 bg-white px-5 text-sm font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-700">
            Masuk ke Dashboard
          </Link>
        </div>
      </section>

      <section aria-labelledby="cara-kerja-judul" className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 id="cara-kerja-judul" className="text-lg font-semibold text-slate-900">Cara Kerja</h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          <li className="rounded border border-slate-200 p-4">
            <p className="text-sm font-semibold text-slate-900">1. Atur Profil Toko</p>
            <p className="mt-1 text-sm text-slate-700">Pilih platform, kategori, dan daftar SKU beserta tanggal aktif diskon biaya layanan.</p>
          </li>
          <li className="rounded border border-slate-200 p-4">
            <p className="text-sm font-semibold text-slate-900">2. Unggah Laporan</p>
            <p className="mt-1 text-sm text-slate-700">Unggah berkas .xlsx atau .csv; kolom data pribadi pembeli dibuang otomatis sebelum disimpan.</p>
          </li>
          <li className="rounded border border-slate-200 p-4">
            <p className="text-sm font-semibold text-slate-900">3. Periksa &amp; Ekspor</p>
            <p className="mt-1 text-sm text-slate-700">Lihat status sesuai, selisih, atau tidak dapat dipastikan beserta dasar aturan, lalu ekspor CSV/PDF.</p>
          </li>
        </ol>
      </section>

      <section aria-labelledby="catatan-jujur-judul" className="rounded-lg border border-slate-200 bg-slate-50 p-6">
        <h2 id="catatan-jujur-judul" className="text-base font-semibold text-slate-900">Catatan Transparansi &amp; Batasan</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li>Bukan produk resmi Shopee atau marketplace mana pun, dan tidak terhubung langsung ke akun marketplace Anda.</li>
          <li>Masih berstatus MVP (siap deploy, belum di-deploy publik) dan belum divalidasi dengan laporan penghasilan asli penjual.</li>
          <li>Pengujian dilakukan memakai data sintetis dan kunci jawaban buatan sendiri dengan tarif contoh yang bersifat ilustratif.</li>
          <li>Tanpa aturan atau data lengkap, hasil pemeriksaan ditandai <code className="rounded bg-slate-200 px-1">tidak_dapat_dipastikan</code>, tidak pernah dianggap sesuai.</li>
        </ul>
      </section>
    </div>
  );
}
