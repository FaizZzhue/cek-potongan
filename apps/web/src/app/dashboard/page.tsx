import Link from "next/link";
import { isIllustrativeRulesAllowed } from "@/server/config";

export default function DashboardPage() {
  const showIllustrativeBanner = isIllustrativeRulesAllowed(process.env);

  return (
    <section className="space-y-6">
      {showIllustrativeBanner && (
        <div role="status" className="rounded-lg border border-amber-400 bg-amber-50 p-4 text-sm font-medium text-amber-950">
          Tarif Ilustratif (Data Uji — Bukan Tarif Resmi). Mode ini hanya untuk demonstrasi dan pengujian.
        </div>
      )}
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-bold text-slate-900">Dashboard Penjual</h1>
        <p className="mt-2 text-sm text-slate-700">
          Belum ada profil toko atau unggahan laporan. Profil toko, unggah laporan, dan hasil audit akan diaktifkan pada tahap berikutnya.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/shop" className="inline-flex min-h-11 items-center rounded bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800">
            Profil Toko &amp; SKU Diskon
          </Link>
          <Link href="/uploads/new" className="inline-flex min-h-11 items-center rounded border border-slate-300 px-4 text-sm font-medium text-slate-900 hover:bg-slate-50">
            Unggah Laporan
          </Link>
        </div>
      </div>
    </section>
  );
}
