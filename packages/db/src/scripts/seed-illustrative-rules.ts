import path from "node:path";
import { fileURLToPath } from "node:url";
import { createDb } from "../client.js";
import { feeRules } from "../schema/index.js";
import { loadRootEnvIfPresent } from "./env-loader.js";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(CURRENT_DIR, "../../../..");

const ILLUSTRATIVE_SEED_RULES = [
  { platform: "shopee", feeType: "tarif_administrasi_persen", category: "busana", rate: "8.0000", fixedAmount: null, validFrom: "2026-10-25", validTo: null, version: 1, sourceUrl: "https://example.com/aturan-uji-ilustratif", isIllustrative: true, publishedAt: new Date("2026-10-25T00:00:00.000Z") },
  { platform: "shopee", feeType: "tarif_diskon_persen", category: "busana", rate: "4.0000", fixedAmount: null, validFrom: "2026-11-05", validTo: null, version: 1, sourceUrl: "https://example.com/aturan-uji-ilustratif", isIllustrative: true, publishedAt: new Date("2026-11-05T00:00:00.000Z") },
  { platform: "shopee", feeType: "biaya_proses_rupiah", category: "busana", rate: null, fixedAmount: 1250, validFrom: "2026-10-25", validTo: null, version: 1, sourceUrl: "https://example.com/aturan-uji-ilustratif", isIllustrative: true, publishedAt: new Date("2026-10-25T00:00:00.000Z") },
] as const;

export interface SeedIllustrativeResult {
  readonly insertedCount: number;
  readonly skippedCount: number;
}

export async function seedIllustrativeRules(databaseUrl: string, env: Readonly<Record<string, string | undefined>> = process.env): Promise<SeedIllustrativeResult> {
  if (env["ALLOW_ILLUSTRATIVE_RULES"] !== "true") {
    throw new Error("Seed aturan ilustratif ditolak: set ALLOW_ILLUSTRATIVE_RULES=true untuk lingkungan pengembangan/demo.");
  }
  const trimmed = databaseUrl.trim();
  if (!trimmed) throw new Error("DATABASE_URL wajib diatur sebelum menjalankan seed.");

  const client = createDb(trimmed);
  try {
    const inserted = await client.db.insert(feeRules).values([...ILLUSTRATIVE_SEED_RULES]).onConflictDoNothing().returning({ id: feeRules.id });
    return { insertedCount: inserted.length, skippedCount: ILLUSTRATIVE_SEED_RULES.length - inserted.length };
  } finally {
    await client.close();
  }
}

const isCliEntry = process.argv[1]?.endsWith("seed-illustrative-rules.ts") || process.argv[1]?.endsWith("seed-illustrative-rules.js");
if (isCliEntry) {
  loadRootEnvIfPresent(REPO_ROOT);
  const dbUrl = process.env["DATABASE_URL"] ?? "";
  seedIllustrativeRules(dbUrl, process.env)
    .then((res) => console.info(`Seed aturan ilustratif selesai: ${res.insertedCount} ditambahkan, ${res.skippedCount} sudah ada.`))
    .catch((err: unknown) => {
      console.error(err instanceof Error ? err.message : "Gagal menjalankan seed aturan ilustratif.");
      process.exit(1);
    });
}
