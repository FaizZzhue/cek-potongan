"""Data SINTETIS berformat mirip Laporan Penghasilan Shopee. Tarif administrasi ILUSTRATIF, bukan tarif resmi."""
import csv, random, datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment

random.seed(2026)
OUT = "/mnt/user-data/outputs/"
AKTIF = dt.date(2026, 11, 5)          # tanggal aktif diskon (rekaan)
TARIF, TARIF_DISKON, PROSES = 8, 4, 1250   # %, %, Rp
# sku: (harga, terdaftar_diskon)
SKU = {"BJU-01": (85000, True), "BJU-02": (120000, True), "TAS-01": (150000, True),
       "AKS-01": (35000, False), "AKS-02": (50000, False)}

def persen(nilai, p):  # pembulatan setengah ke atas, rupiah bulat
    return (nilai * p + 50) // 100

orders = []
for i in range(1, 201):
    tgl = dt.date(2026, 10, 25) + dt.timedelta(days=(i - 1) * 37 // 200)
    sku = random.choice(list(SKU)); qty = random.choice([1, 1, 1, 2, 3])
    harga = SKU[sku][0] * qty
    berhak = SKU[sku][1] and tgl >= AKTIF
    admin = persen(harga, TARIF_DISKON if berhak else TARIF)
    orders.append(dict(no=f"SINTETIS{i:05d}", tgl=tgl, sku=sku, qty=qty, harga=harga, berhak=berhak,
                       admin=admin, proses=PROSES, layanan=0, salah_total=0, kasus={}))

# Selisih yang sengaja ditanam
pool = orders[:]; random.shuffle(pool)
def ambil(n, syarat):
    pilih = [o for o in pool if syarat(o) and not o["kasus"] and not o.get("dipakai")][:n]
    assert len(pilih) == n
    for o in pilih: o["dipakai"] = True
    return pilih
for o in ambil(8, lambda o: o["berhak"]):
    o["admin"] = persen(o["harga"], TARIF); o["kasus"]["administrasi"] = ("selisih", "diskon_tidak_diterapkan")
for o in ambil(5, lambda o: not o["berhak"]):
    o["admin"] = persen(o["harga"], TARIF + 1); o["kasus"]["administrasi"] = ("selisih", "tarif_terlalu_tinggi")
for o in ambil(4, lambda o: True):
    o["proses"] = PROSES * 2; o["kasus"]["proses_pesanan"] = ("selisih", "biaya_proses_ganda")
for o in ambil(6, lambda o: True):
    o["layanan"] = 2000; o["kasus"]["layanan_program"] = ("tidak_dapat_dipastikan", "tidak_ada_aturan")
for o in ambil(3, lambda o: True):
    o["salah_total"] = -500; o["kasus"]["total"] = ("selisih", "total_tidak_cocok_komponen")

kolom = ["No. Pesanan", "No. Pengajuan", "Lihat berdasarkan", "Kode SKU (asumsi)", "Jumlah (asumsi)",
         "Username (Pembeli)", "Waktu Pesanan Dibuat", "Tanggal Dana Dilepaskan", "Harga Produk",
         "Jumlah Pengembalian Dana ke Pembeli", "Biaya Administrasi (termasuk PPN 11%)", "Biaya Proses Pesanan",
         "Biaya Program (sintetis)", "Total Penghasilan"]
# Parser publik membaca kolom biaya di antara "Harga Produk" dan "Username (Pembeli)"
kolom = kolom[:5] + kolom[6:] + ["Username (Pembeli)"]

wb = Workbook(); s = wb.active; s.title = "Summary"
bold = Font(name="Arial", bold=True); biasa = Font(name="Arial")
ws = wb.create_sheet("Penghasilan")
ws.append(["DATA SINTETIS untuk pengujian. Bukan laporan asli Shopee; tarif ilustratif."])
grup = [""] * len(kolom)
grup[kolom.index("Biaya Administrasi (termasuk PPN 11%)")] = "Biaya Platform"
grup[kolom.index("Biaya Program (sintetis)")] = "Biaya Layanan"
grup[kolom.index("Total Penghasilan")] = "Total"
ws.append(grup); ws.append(kolom)
for n, o in enumerate(orders, 1):
    total = o["harga"] - o["admin"] - o["proses"] - o["layanan"] + o["salah_total"]
    o["total"] = total
    data = {"No. Pesanan": o["no"], "No. Pengajuan": "", "Lihat berdasarkan": "Order", "Kode SKU (asumsi)": o["sku"],
            "Jumlah (asumsi)": o["qty"], "Waktu Pesanan Dibuat": o["tgl"].isoformat(),
            "Tanggal Dana Dilepaskan": (o["tgl"] + dt.timedelta(days=7)).isoformat(), "Harga Produk": o["harga"],
            "Jumlah Pengembalian Dana ke Pembeli": 0, "Biaya Administrasi (termasuk PPN 11%)": -o["admin"],
            "Biaya Proses Pesanan": -o["proses"], "Biaya Program (sintetis)": -o["layanan"],
            "Total Penghasilan": total, "Username (Pembeli)": f"pembeli_rekaan_{n:03d}"}
    ws.append([data[k] for k in kolom])

s.append(["DATA SINTETIS"]); s.append(["Username (Penjual)", "toko_contoh_sintetis"])
for lab, val in [("Biaya Administrasi", -sum(o["admin"] for o in orders)),
                 ("Biaya Proses Pesanan", -sum(o["proses"] for o in orders))]:
    s.append([lab, val])
for sh in (s, ws):
    for row in sh.iter_rows():
        for c in row:
            c.font = biasa
            if isinstance(c.value, int): c.number_format = '#,##0;-#,##0'
for c in ws[3]: c.font = bold; c.alignment = Alignment(wrap_text=True, vertical="top")
for c in ws[2]: c.font = bold
for col in "ABCDEFGHIJKLMN": ws.column_dimensions[col].width = 18
s.column_dimensions["A"].width = 26; s.column_dimensions["B"].width = 24
ws.freeze_panes = "B4"
wb.save(OUT + "Income_sintetis_shopee.xlsx")

with open(OUT + "aturan_uji.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["jenis", "kunci", "nilai", "berlaku_mulai", "catatan"])
    w.writerow(["tarif_administrasi_persen", "semua", TARIF, "2026-10-25", "ilustratif"])
    w.writerow(["tarif_diskon_persen", "sku_terdaftar", TARIF_DISKON, AKTIF, "ilustratif, diskon 50%"])
    w.writerow(["biaya_proses_rupiah", "per_pesanan", PROSES, "2026-10-25", "angka dari sumber publik"])
    for k, (_, d) in SKU.items():
        if d: w.writerow(["sku_terdaftar_diskon", k, "ya", AKTIF, "rekaan"])

with open(OUT + "kunci_jawaban.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["no_pesanan", "pemeriksaan", "status", "alasan", "aktual", "seharusnya", "selisih"])
    for o in orders:
        adm = persen(o["harga"], TARIF_DISKON if o["berhak"] else TARIF)
        cek = [("administrasi", o["admin"], adm), ("proses_pesanan", o["proses"], PROSES),
               ("total", o["total"], o["harga"] - o["admin"] - o["proses"] - o["layanan"])]
        if o["layanan"]: cek.append(("layanan_program", o["layanan"], ""))
        for nama, a, e in cek:
            st, al = o["kasus"].get(nama, ("sesuai", ""))
            w.writerow([o["no"], nama, st, al, a, e, "" if e == "" else a - e])
