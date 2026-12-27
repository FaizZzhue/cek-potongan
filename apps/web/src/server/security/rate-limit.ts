import { eq, sql } from "drizzle-orm";
import { authRateLimits, type Database } from "@cek-potongan/db";

export const WINDOW_15_MIN_MS = 15 * 60 * 1000;
export const MAX_IP_EMAIL_ATTEMPTS = 5;
export const MAX_IP_ATTEMPTS = 20;

export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
  readonly attempts: number;
}

export async function consumeRateLimit(db: Database, key: string, maxAttempts: number, windowMs = WINDOW_15_MIN_MS): Promise<RateLimitDecision> {
  const windowSeconds = Math.ceil(windowMs / 1000);
  const result = await db.execute<{ attempts: number; retry_after_seconds: number }>(sql`
    INSERT INTO auth_rate_limits (key, attempts, window_started_at, blocked_until)
    VALUES (${key}, 1, now(), NULL)
    ON CONFLICT (key) DO UPDATE SET
      attempts = CASE
        WHEN auth_rate_limits.window_started_at + (${windowSeconds} * interval '1 second') <= now() THEN 1
        ELSE auth_rate_limits.attempts + 1
      END,
      window_started_at = CASE
        WHEN auth_rate_limits.window_started_at + (${windowSeconds} * interval '1 second') <= now() THEN now()
        ELSE auth_rate_limits.window_started_at
      END
    RETURNING
      attempts,
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM ((window_started_at + (${windowSeconds} * interval '1 second')) - now()))))::int AS retry_after_seconds
  `);

  const row = result.rows[0];
  const attempts = row?.attempts ?? 1;
  const retryAfterSeconds = row?.retry_after_seconds ?? windowSeconds;
  return { allowed: attempts <= maxAttempts, retryAfterSeconds, attempts };
}

export async function checkRateLimitBlocked(db: Database, key: string, maxAttempts: number, windowMs = WINDOW_15_MIN_MS): Promise<RateLimitDecision> {
  const [row] = await db.select().from(authRateLimits).where(eq(authRateLimits.key, key));
  if (!row) return { allowed: true, retryAfterSeconds: 0, attempts: 0 };

  const elapsedMs = Date.now() - row.windowStartedAt.getTime();
  if (elapsedMs >= windowMs) return { allowed: true, retryAfterSeconds: 0, attempts: 0 };

  const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - elapsedMs) / 1000));
  return { allowed: row.attempts < maxAttempts, retryAfterSeconds, attempts: row.attempts };
}

export async function clearRateLimit(db: Database, key: string): Promise<void> {
  await db.delete(authRateLimits).where(eq(authRateLimits.key, key));
}
