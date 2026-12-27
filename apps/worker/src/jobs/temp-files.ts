import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { and, eq, inArray, lte } from "drizzle-orm";
import { uploads, type Database } from "@cek-potongan/db";

export const TEMP_FILE_MAX_AGE_MS = 23 * 60 * 60 * 1000;

const EXPIRABLE_UPLOAD_STATUSES = ["uploaded", "needs_mapping"] as const;

const UUID_PREFIX_PATTERN = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\.|$)/i;

export function resolveSafeTempFilePath(tempDir: string, filePath: string): string | null {
  const resolvedDir = path.resolve(tempDir);
  const resolvedTarget = path.resolve(filePath);
  const relative = path.relative(resolvedDir, resolvedTarget);
  if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) {
    return null;
  }
  return resolvedTarget;
}

export async function removeTempFileSafely(tempDir: string, filePath: string): Promise<boolean> {
  const safePath = resolveSafeTempFilePath(tempDir, filePath);
  if (!safePath) return false;
  try {
    await unlink(safePath);
    return true;
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw err;
  }
}

export async function cleanupExpiredTempFiles(
  db: Database,
  tempDir: string,
  nowMs = Date.now(),
  maxAgeMs = TEMP_FILE_MAX_AGE_MS,
): Promise<{ deletedFiles: number; failedUploads: number }> {
  const resolvedDir = path.resolve(tempDir);
  let entries: string[];
  try {
    entries = await readdir(resolvedDir);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return { deletedFiles: 0, failedUploads: 0 };
    throw err;
  }

  let deletedFiles = 0;
  const expiredUploadIds = new Set<string>();

  for (const name of entries) {
    const fullPath = resolveSafeTempFilePath(resolvedDir, path.join(resolvedDir, name));
    if (!fullPath) continue;
    const info = await stat(fullPath);
    if (!info.isFile() || nowMs - info.mtimeMs < maxAgeMs) continue;

    await unlink(fullPath);
    deletedFiles += 1;
    const match = UUID_PREFIX_PATTERN.exec(name);
    if (match?.[1]) expiredUploadIds.add(match[1]);
  }

  let failedUploads = 0;
  for (const uploadId of expiredUploadIds) {
    const updated = await db
      .update(uploads)
      .set({ status: "failed" })
      .where(and(eq(uploads.id, uploadId), inArray(uploads.status, [...EXPIRABLE_UPLOAD_STATUSES])))
      .returning({ id: uploads.id });
    failedUploads += updated.length;
  }

  const cutoffDate = new Date(nowMs - maxAgeMs);
  const staleByTime = await db
    .update(uploads)
    .set({ status: "failed" })
    .where(and(inArray(uploads.status, [...EXPIRABLE_UPLOAD_STATUSES]), lte(uploads.createdAt, cutoffDate)))
    .returning({ id: uploads.id });
  failedUploads += staleByTime.length;

  return { deletedFiles, failedUploads };
}
