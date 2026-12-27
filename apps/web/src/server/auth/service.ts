import { z } from "zod";
import { auditLogs, feeRules, type Database } from "@cek-potongan/db";
import { isIllustrativeRulesAllowed, type EnvRecord } from "../config.js";
import { jsonError, jsonOk } from "../http.js";
import { resolveClientIp } from "../security/client-ip.js";
import { isCsrfOriginValid } from "../security/csrf.js";
import { checkRateLimitBlocked, clearRateLimit, consumeRateLimit, MAX_IP_ATTEMPTS, MAX_IP_EMAIL_ATTEMPTS } from "../security/rate-limit.js";
import type { AppAuth } from "./auth-instance.js";
import { findOwnedShop, getAuthenticatedSession } from "./guards.js";

export interface AuthServiceContext {
  readonly db: Database;
  readonly auth: AppAuth;
  readonly env?: EnvRecord;
}

const registerSchema = z.object({ name: z.string().trim().min(1).max(120), email: z.string().trim().email().max(254), password: z.string().min(8).max(128) });
const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) });
const emailOnlySchema = z.object({ email: z.string().trim().email().max(254) });
const verifyEmailSchema = z.object({ token: z.string().trim().min(1) });
const resetConfirmSchema = z.object({ token: z.string().trim().min(1), newPassword: z.string().min(8).max(128) });
const createFeeRuleSchema = z.object({
  platform: z.string().trim().min(1),
  feeType: z.string().trim().min(1),
  category: z.string().trim().min(1),
  rate: z.string().nullable().optional(),
  fixedAmount: z.number().int().nullable().optional(),
  validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  validTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  version: z.number().int().positive(),
  sourceUrl: z.string().url(),
  isIllustrative: z.boolean().optional(),
  publish: z.boolean().optional(),
});

async function parseJsonBody<T>(request: Request, schema: z.ZodType<T>): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { ok: false, response: jsonError(400, "VALIDATION_ERROR", "Body JSON tidak valid.") };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, response: jsonError(400, "VALIDATION_ERROR", "Data permintaan tidak valid.") };
  }
  return { ok: true, data: parsed.data };
}

function guardCsrfAndIp(request: Request, env: EnvRecord): { ok: true; ip: string } | { ok: false; response: Response } {
  if (!isCsrfOriginValid(request, env)) {
    return { ok: false, response: jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.") };
  }
  const ipRes = resolveClientIp(request.headers, env);
  if (!ipRes.ok) {
    return { ok: false, response: jsonError(503, ipRes.code, ipRes.message) };
  }
  return { ok: true, ip: ipRes.ip };
}

async function consumeDualRateLimit(db: Database, scope: string, ip: string, email: string): Promise<Response | null> {
  const ipDecision = await consumeRateLimit(db, `${scope}:ip:${ip}`, MAX_IP_ATTEMPTS);
  if (!ipDecision.allowed) {
    return jsonError(429, "RATE_LIMITED", "Terlalu banyak permintaan. Coba lagi nanti.", { "retry-after": String(ipDecision.retryAfterSeconds) });
  }
  const pairDecision = await consumeRateLimit(db, `${scope}:ip_email:${ip}:${email.toLowerCase()}`, MAX_IP_EMAIL_ATTEMPTS);
  if (!pairDecision.allowed) {
    return jsonError(429, "RATE_LIMITED", "Terlalu banyak percobaan. Coba lagi nanti.", { "retry-after": String(pairDecision.retryAfterSeconds) });
  }
  return null;
}

export async function handleRegister(ctx: AuthServiceContext, request: Request): Promise<Response> {
  const env = ctx.env ?? process.env;
  const guard = guardCsrfAndIp(request, env);
  if (!guard.ok) return guard.response;

  const body = await parseJsonBody(request, registerSchema);
  if (!body.ok) return body.response;

  const limited = await consumeDualRateLimit(ctx.db, "register", guard.ip, body.data.email);
  if (limited) return limited;

  try {
    await ctx.auth.api.signUpEmail({
      body: { name: body.data.name, email: body.data.email.toLowerCase(), password: body.data.password },
      headers: request.headers,
    });
  } catch {
    // Intentionally swallow duplicate-email errors to prevent account enumeration.
  }

  return jsonOk({ message: "Jika email valid, tautan verifikasi telah dikirim." }, 200);
}

export async function handleResendVerification(ctx: AuthServiceContext, request: Request): Promise<Response> {
  const env = ctx.env ?? process.env;
  const guard = guardCsrfAndIp(request, env);
  if (!guard.ok) return guard.response;

  const body = await parseJsonBody(request, emailOnlySchema);
  if (!body.ok) return body.response;

  const limited = await consumeDualRateLimit(ctx.db, "resend_verify", guard.ip, body.data.email);
  if (limited) return limited;

  try {
    await ctx.auth.api.sendVerificationEmail({ body: { email: body.data.email.toLowerCase() }, headers: request.headers });
  } catch {
    // Generic success prevents account enumeration.
  }

  return jsonOk({ message: "Jika email terdaftar dan belum terverifikasi, tautan verifikasi telah dikirim." }, 200);
}

export async function handleVerifyEmail(ctx: AuthServiceContext, request: Request): Promise<Response> {
  const env = ctx.env ?? process.env;
  if (!isCsrfOriginValid(request, env)) {
    return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");
  }

  const body = await parseJsonBody(request, verifyEmailSchema);
  if (!body.ok) return body.response;

  try {
    await ctx.auth.api.verifyEmail({ query: { token: body.data.token }, headers: request.headers });
    return jsonOk({ verified: true, message: "Email berhasil diverifikasi. Silakan masuk." });
  } catch {
    return jsonError(400, "INVALID_TOKEN", "Token verifikasi tidak valid atau sudah kedaluwarsa.");
  }
}

export async function handleLogin(ctx: AuthServiceContext, request: Request): Promise<Response> {
  const env = ctx.env ?? process.env;
  const guard = guardCsrfAndIp(request, env);
  if (!guard.ok) return guard.response;

  const body = await parseJsonBody(request, loginSchema);
  if (!body.ok) return body.response;

  const ipDecision = await consumeRateLimit(ctx.db, `login:ip:${guard.ip}`, MAX_IP_ATTEMPTS);
  if (!ipDecision.allowed) {
    return jsonError(429, "RATE_LIMITED", "Terlalu banyak percobaan masuk. Coba lagi nanti.", { "retry-after": String(ipDecision.retryAfterSeconds) });
  }

  const pairKey = `login:ip_email:${guard.ip}:${body.data.email.toLowerCase()}`;
  const pairCheck = await checkRateLimitBlocked(ctx.db, pairKey, MAX_IP_EMAIL_ATTEMPTS);
  if (!pairCheck.allowed) {
    return jsonError(429, "RATE_LIMITED", "Terlalu banyak percobaan masuk gagal. Coba lagi nanti.", { "retry-after": String(pairCheck.retryAfterSeconds) });
  }

  try {
    const res = await ctx.auth.api.signInEmail({
      body: { email: body.data.email.toLowerCase(), password: body.data.password },
      headers: request.headers,
      asResponse: true,
    });
    if (!res.ok) {
      await consumeRateLimit(ctx.db, pairKey, MAX_IP_EMAIL_ATTEMPTS);
      return jsonError(401, "INVALID_CREDENTIALS", "Email atau kata sandi salah, atau email belum diverifikasi.");
    }

    await clearRateLimit(ctx.db, pairKey);
    const outHeaders = new Headers();
    const cookies = res.headers.getSetCookie();
    for (const cookie of cookies) outHeaders.append("set-cookie", cookie);
    return jsonOk({ authenticated: true }, 200, outHeaders);
  } catch {
    await consumeRateLimit(ctx.db, pairKey, MAX_IP_EMAIL_ATTEMPTS);
    return jsonError(401, "INVALID_CREDENTIALS", "Email atau kata sandi salah, atau email belum diverifikasi.");
  }
}

export async function handleLogout(ctx: AuthServiceContext, request: Request): Promise<Response> {
  const env = ctx.env ?? process.env;
  if (!isCsrfOriginValid(request, env)) {
    return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");
  }
  const res = await ctx.auth.api.signOut({ headers: request.headers, asResponse: true });
  const outHeaders = new Headers();
  for (const cookie of res.headers.getSetCookie()) outHeaders.append("set-cookie", cookie);
  return jsonOk({ signedOut: true }, 200, outHeaders);
}

export async function handleMe(ctx: AuthServiceContext, request: Request): Promise<Response> {
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");
  return jsonOk({ user: session });
}

export async function handleResetRequest(ctx: AuthServiceContext, request: Request): Promise<Response> {
  const env = ctx.env ?? process.env;
  const guard = guardCsrfAndIp(request, env);
  if (!guard.ok) return guard.response;

  const body = await parseJsonBody(request, emailOnlySchema);
  if (!body.ok) return body.response;

  const limited = await consumeDualRateLimit(ctx.db, "reset", guard.ip, body.data.email);
  if (limited) return limited;

  try {
    await ctx.auth.api.requestPasswordReset({
      body: { email: body.data.email.toLowerCase(), redirectTo: "/reset-password" },
      headers: request.headers,
    });
  } catch {
    // Generic success prevents account enumeration.
  }

  return jsonOk({ message: "Jika email terdaftar, tautan atur ulang kata sandi telah dikirim." }, 200);
}

export async function handleResetConfirm(ctx: AuthServiceContext, request: Request): Promise<Response> {
  const env = ctx.env ?? process.env;
  const guard = guardCsrfAndIp(request, env);
  if (!guard.ok) return guard.response;

  const ipDecision = await consumeRateLimit(ctx.db, `reset_confirm:ip:${guard.ip}`, MAX_IP_ATTEMPTS);
  if (!ipDecision.allowed) {
    return jsonError(429, "RATE_LIMITED", "Terlalu banyak permintaan. Coba lagi nanti.", { "retry-after": String(ipDecision.retryAfterSeconds) });
  }

  const body = await parseJsonBody(request, resetConfirmSchema);
  if (!body.ok) return body.response;

  try {
    await ctx.auth.api.resetPassword({
      body: { token: body.data.token, newPassword: body.data.newPassword },
      headers: request.headers,
    });
    return jsonOk({ reset: true, message: "Kata sandi berhasil diperbarui. Semua sesi lama telah dicabut." });
  } catch {
    return jsonError(400, "INVALID_TOKEN", "Token atur ulang kata sandi tidak valid atau sudah digunakan.");
  }
}

export async function handleGetOwnedShop(ctx: AuthServiceContext, request: Request, shopId: string): Promise<Response> {
  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");

  const shop = await findOwnedShop(ctx.db, session.userId, shopId);
  if (!shop) return jsonError(404, "NOT_FOUND", "Toko tidak ditemukan.");
  return jsonOk({ shop });
}

export async function handleAdminCreateFeeRule(ctx: AuthServiceContext, request: Request): Promise<Response> {
  const env = ctx.env ?? process.env;
  if (!isCsrfOriginValid(request, env)) return jsonError(403, "CSRF_FORBIDDEN", "Origin permintaan tidak diizinkan.");

  const session = await getAuthenticatedSession(ctx.auth, request.headers);
  if (!session) return jsonError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");
  if (session.role !== "admin") return jsonError(403, "FORBIDDEN", "Akses khusus admin.");

  const body = await parseJsonBody(request, createFeeRuleSchema);
  if (!body.ok) return body.response;

  const isIllustrative = body.data.isIllustrative ?? false;
  if (isIllustrative && !isIllustrativeRulesAllowed(env)) {
    return jsonError(403, "ILLUSTRATIVE_RULES_DISABLED", "Aturan tarif ilustratif tidak diizinkan pada lingkungan ini.");
  }

  const [created] = await ctx.db.transaction(async (tx) => {
    const inserted = await tx
      .insert(feeRules)
      .values({
        platform: body.data.platform,
        feeType: body.data.feeType,
        category: body.data.category,
        rate: body.data.rate ?? null,
        fixedAmount: body.data.fixedAmount ?? null,
        validFrom: body.data.validFrom,
        validTo: body.data.validTo ?? null,
        version: body.data.version,
        sourceUrl: body.data.sourceUrl,
        isIllustrative,
        publishedAt: body.data.publish ? new Date() : null,
      })
      .returning();
    if (body.data.publish) {
      await tx.insert(auditLogs).values({ userId: session.userId, action: "fee_rule_published" });
    }
    return inserted;
  });

  return jsonOk({ rule: created }, 201);
}
