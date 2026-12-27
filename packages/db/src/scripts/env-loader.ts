import fs from "node:fs";
import path from "node:path";

export function loadRootEnvIfPresent(repoRoot: string): void {
  const envPath = path.join(repoRoot, ".env");
  if (!fs.existsSync(envPath)) return;
  if (typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envPath);
  }
}

export function resolveSharedTempDir(rawTempDir: string, repoRoot: string): string {
  const trimmed = rawTempDir.trim();
  return path.isAbsolute(trimmed) ? trimmed : path.resolve(repoRoot, trimmed);
}
