export interface HeroChipItem {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly positionClass: string;
  readonly rotateClass: string;
}

export interface ComparisonScenario {
  readonly id: "charged" | "expected";
  readonly radioLabel: string;
  readonly receivedPct: number;
  readonly adminPct: number;
  readonly adminRupiah: number;
  readonly receivedRupiah: number;
  readonly processRupiah: number;
  readonly accentClass: string;
}

export interface UmkStackCardItem {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly surfaceClass: string;
  readonly rotateClass: string;
  readonly stickyTopPx: number;
}

export interface WorkflowStepItem {
  readonly stepNumber: string;
  readonly title: string;
  readonly description: string;
}

export interface StatusCardItem {
  readonly id: string;
  readonly title: string;
  readonly backDescription: string;
  readonly frontBgClass: string;
}

export interface FaqChatItem {
  readonly question: string;
  readonly answer: string;
}

export const HERO_CHIPS: readonly HeroChipItem[] = [
  { id: "admin", label: "Biaya administrasi", value: "−Rp12.000", positionClass: "md:absolute md:left-[3%] md:top-7", rotateClass: "md:-rotate-6" },
  { id: "expected", label: "Harusnya", value: "−Rp6.000", positionClass: "md:absolute md:right-[5%] md:top-12", rotateClass: "md:rotate-5" },
  { id: "process", label: "Biaya proses", value: "−Rp1.250", positionClass: "md:absolute md:left-[10%] md:bottom-7", rotateClass: "md:rotate-4" },
  { id: "sample", label: "Contoh audit", value: "580 sesuai", positionClass: "md:absolute md:right-[10%] md:bottom-5", rotateClass: "md:-rotate-4" },
];

export const FEE_MARQUEE_ITEMS: readonly string[] = [
  "Biaya administrasi",
  "Komisi",
  "Biaya proses pesanan",
  "Layanan program",
  "Iklan",
  "Total diterima",
];

export const COMPARISON_SCENARIOS: Readonly<Record<"charged" | "expected", ComparisonScenario>> = {
  charged: {
    id: "charged",
    radioLabel: "Yang dipotong",
    receivedPct: 91.17,
    adminPct: 8,
    adminRupiah: 12000,
    receivedRupiah: 136750,
    processRupiah: 1250,
    accentClass: "text-[var(--color-ink)]",
  },
  expected: {
    id: "expected",
    radioLabel: "Yang seharusnya",
    receivedPct: 95.17,
    adminPct: 4,
    adminRupiah: 6000,
    receivedRupiah: 142750,
    processRupiah: 1250,
    accentClass: "text-[var(--color-brand)]",
  },
};

export const UMK_STACK_CARDS: readonly UmkStackCardItem[] = [
  {
    id: "who",
    title: "Siapa yang berhak",
    body: "Usaha mikro dan kecil yang hanya menjual produk dalam negeri. Ada kategori yang dikecualikan.",
    surfaceClass: "bg-[var(--color-brand)] text-white",
    rotateClass: "-rotate-1",
    stickyTopPx: 80,
  },
  {
    id: "how",
    title: "Cara mendaftar",
    body: "Lewat SAPA UMKM dengan daftar SKU, lalu menunggu verifikasi.",
    surfaceClass: "bg-[var(--color-accent-yellow)] text-[var(--color-ink)]",
    rotateClass: "rotate-1",
    stickyTopPx: 108,
  },
  {
    id: "what",
    title: "Yang didiskon",
    body: "Administrasi, komisi, atau aplikasi dasar. Iklan dan promosi tidak termasuk.",
    surfaceClass: "bg-[var(--color-accent-pink)] text-[var(--color-ink)]",
    rotateClass: "-rotate-0.5",
    stickyTopPx: 136,
  },
];

export const WORKFLOW_STEPS: readonly WorkflowStepItem[] = [
  { stepNumber: "1", title: "Atur toko", description: "Isi SKU terdaftar dan tanggal aktifnya." },
  { stepNumber: "2", title: "Unggah laporan", description: "File .xlsx atau .csv sampai 10 MB." },
  { stepNumber: "3", title: "Tindak lanjuti", description: "Unduh berkas klarifikasi CSV atau PDF." },
];

export const STATUS_CARDS: readonly StatusCardItem[] = [
  {
    id: "sesuai",
    title: "Sesuai",
    backDescription: "Potongan cocok dengan aturan yang berlaku pada tanggal pesanan.",
    frontBgClass: "bg-[var(--color-status-ok)] text-white",
  },
  {
    id: "selisih",
    title: "Selisih",
    backDescription: "Terlihat nilai aktual, nilai seharusnya, dan sumber aturannya.",
    frontBgClass: "bg-[var(--color-status-diff)] text-white",
  },
  {
    id: "belum-pasti",
    title: "Belum pasti",
    backDescription: "Data atau aturan kurang, atau ada kolom biaya tak dikenal. Tidak pernah dianggap sesuai.",
    frontBgClass: "bg-[var(--color-status-unknown)] text-white",
  },
];

export const FAQ_CHAT_ITEMS: readonly FaqChatItem[] = [
  {
    question: "Perlu kata sandi marketplace?",
    answer: "Tidak. Cukup unggah file laporan penghasilan (.xlsx atau .csv) yang Anda unduh sendiri.",
  },
  {
    question: "Data pembeli saya aman?",
    answer: "Dibuang saat diproses lewat penyaringan kolom allowlist. File mentah dihapus paling lama 24 jam.",
  },
  {
    question: "Kalau aturannya tidak ada?",
    answer: "Baris diberi status tidak dapat dipastikan beserta alasannya, tidak pernah dianggap sesuai.",
  },
  {
    question: "Klarifikasi dikirim otomatis?",
    answer: "Tidak. Anda yang meninjau daftar selisih dan mengirim berkas klarifikasi sendiri.",
  },
];

export function formatIndonesianInteger(value: number, separator: string = "."): string {
  const rounded = Math.round(value);
  const formatted = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(rounded);
  return separator ? formatted.replace(/,/g, separator) : formatted.replace(/,/g, "");
}
