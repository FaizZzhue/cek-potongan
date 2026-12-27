import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb } from "../client.js";
import { loadRootEnvIfPresent } from "./env-loader.js";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(CURRENT_DIR, "../../../..");
const MIGRATIONS_DIR = path.resolve(CURRENT_DIR, "../../drizzle");

export async function runLocalMigrations(databaseUrl: string): Promise<void> {
  const trimmed = databaseUrl.trim();
  if (!trimmed) throw new Error("DATABASE_URL wajib diatur sebelum menjalankan migrasi.");

  const client = createDb(trimmed);
  try {
    await migrate(client.db, { migrationsFolder: MIGRATIONS_DIR });
  } finally {
    await client.close();
  }
}

const isCliEntry = process.argv[1]?.endsWith("migrate.ts") || process.argv[1]?.endsWith("migrate.js");
if (isCliEntry) {
  loadRootEnvIfPresent(REPO_ROOT);
  const dbUrl = process.env["DATABASE_URL"] ?? "";
  runLocalMigrations(dbUrl)
    .then(() => console.info("Migrasi database selesai."))
    .catch((err: unknown) => {
      console.error(err instanceof Error ? err.message : "Gagal menjalankan migrasi.");
      process.exit(1);
    });
}
