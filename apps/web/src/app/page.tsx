import Link from "next/link";

export default function HomePage() {
  return (
    <section className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
        Audit Potongan Marketplace per Pesanan untuk Penjual UMK
      </h1>
      <p className="max-w-2xl text-base text-slate-700">
        Unggah laporan penghasilan marketplace Anda dan periksa setiap potongan terhadap aturan tarif bertanggal, termasuk diskon biaya layanan 50% untuk SKU terdaftar.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/register" className="inline-flex min-h-11 items-center rounded bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800">
          Buat Akun
        </Link>
        <Link href="/login" className="inline-flex min-h-11 items-center rounded border border-slate-300 bg-white px-5 text-sm font-medium text-slate-900 hover:bg-slate-50">
          Masuk ke Dashboard
        </Link>
      </div>
    </section>
  );
}
