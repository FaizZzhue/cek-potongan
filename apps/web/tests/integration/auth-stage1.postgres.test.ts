import path from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, shops, users, verifications, type DatabaseClient } from "@cek-potongan/db";
import { loadPublishedRulesForShop } from "../../../worker/src/jobs/rule-loader.js";
import { POST as adminFeeRulePost } from "../../src/app/api/v1/admin/fee-rules/route.js";
import { POST as loginPost } from "../../src/app/api/v1/auth/login/route.js";
import { POST as logoutPost } from "../../src/app/api/v1/auth/logout/route.js";
import { GET as meGet } from "../../src/app/api/v1/auth/me/route.js";
import { POST as registerPost } from "../../src/app/api/v1/auth/register/route.js";
import { POST as resendVerifyPost } from "../../src/app/api/v1/auth/resend-verification/route.js";
import { POST as resetPost } from "../../src/app/api/v1/auth/reset/route.js";
import { GET as shopGet } from "../../src/app/api/v1/shops/[id]/route.js";
import { createAppAuth } from "../../src/server/auth/auth-instance.js";
import { setWebRuntimeForTests } from "../../src/server/runtime.js";
import { handleAdminCreateFeeRule, handleGetOwnedShop, handleLogin, handleMe, handleRegister, handleResetConfirm, handleResetRequest, handleVerifyEmail, type AuthServiceContext } from "../../src/server/auth/service.js";
import { createEmailSender, type EmailSender } from "../../src/server/email/sender.js";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(CURRENT_DIR, "../../../../packages/db/drizzle");
const DATABASE_URL = process.env["DATABASE_URL"];
const ORIGIN = "http://localhost:3000";

function makeJsonReq(urlPath: string, body: unknown, extraHeaders?: Record<string, string>): Request {
  return new Request(`${ORIGIN}${urlPath}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN, ...extraHeaders },
    body: JSON.stringify(body),
  });
}

function extractCookieHeader(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .filter(Boolean)
    .join("; ");
}

function extractTokenFromUrl(emailUrl: string): string {
  const parsed = new URL(emailUrl);
  const queryToken = parsed.searchParams.get("token");
  if (queryToken) return queryToken;
  const parts = parsed.pathname.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

describe.runIf(Boolean(DATABASE_URL))("apps/web Stage 1 auth, isolation, and rate-limit PostgreSQL integration", () => {
  let client: DatabaseClient;
  let emailSender: EmailSender;
  let ctx: AuthServiceContext;

  const baseEnv = {
    NODE_ENV: "test",
    APP_ORIGIN: ORIGIN,
    TRUSTED_IP_HEADER: "x-real-ip",
  };

  beforeAll(async () => {
    client = createDb(DATABASE_URL!);
    await client.pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
    await client.pool.query("DROP SCHEMA IF EXISTS drizzle CASCADE;");
    await migrate(client.db, { migrationsFolder: MIGRATIONS_DIR });

    emailSender = createEmailSender({ NODE_ENV: "test" });
    const auth = createAppAuth({
      db: client.db,
      emailSender,
      baseURL: ORIGIN,
      secret: "test-secret-with-at-least-thirty-two-characters-1234",
      isProduction: false,
    });
    ctx = { db: client.db, auth, env: baseEnv };
    setWebRuntimeForTests({ dbClient: client, emailSender, auth, tempDir: ".", serviceContext: ctx });
  });

  afterAll(async () => {
    setWebRuntimeForTests(null);
    if (client) await client.close();
  });

  it("enforces mandatory email verification, anti-enumeration, hashed verification tokens, and single-use password reset revoking old sessions", async () => {
    const reg1 = await handleRegister(ctx, makeJsonReq("/api/v1/auth/register", { name: "Rina", email: "rina@toko.id", password: "Password123!" }, { "x-real-ip": "10.0.0.1" }));
    const regDup = await handleRegister(ctx, makeJsonReq("/api/v1/auth/register", { name: "Rina", email: "rina@toko.id", password: "Password123!" }, { "x-real-ip": "10.0.0.1" }));
    expect(reg1.status).toBe(200);
    expect(regDup.status).toBe(200);
    expect(await reg1.json()).toEqual(await regDup.json());

    // Unverified account must NOT obtain a session.
    const unverifiedLogin = await handleLogin(ctx, makeJsonReq("/api/v1/auth/login", { email: "rina@toko.id", password: "Password123!" }, { "x-real-ip": "10.0.0.1" }));
    expect(unverifiedLogin.status).toBe(401);
    expect(unverifiedLogin.headers.getSetCookie()).toHaveLength(0);

    // Verification token in DB must be hashed (raw token must not match identifier).
    const verifyEmailMsg = emailSender.outbox?.find((m) => m.purpose === "verify_email" && m.to === "rina@toko.id");
    expect(verifyEmailMsg).toBeDefined();
    expect(new URL(verifyEmailMsg!.url).pathname).toBe("/verify-email");
    const verifyToken = extractTokenFromUrl(verifyEmailMsg!.url);
    const verRows = await client.db.select().from(verifications);
    expect(verRows.some((r) => r.identifier.includes(verifyToken))).toBe(false);

    // Verify email -> login succeeds with HttpOnly cookie.
    const verifyRes = await handleVerifyEmail(ctx, new Request(`${ORIGIN}/api/v1/auth/verify-email?token=${encodeURIComponent(verifyToken)}`));
    expect(verifyRes.status).toBe(200);

    const loginRes = await handleLogin(ctx, makeJsonReq("/api/v1/auth/login", { email: "rina@toko.id", password: "Password123!" }, { "x-real-ip": "10.0.0.1" }));
    expect(loginRes.status).toBe(200);
    const setCookies = loginRes.headers.getSetCookie();
    expect(setCookies.some((c) => /httponly/i.test(c) && /samesite=lax/i.test(c))).toBe(true);
    const oldCookie = extractCookieHeader(loginRes);

    const meBeforeReset = await handleMe(ctx, new Request(`${ORIGIN}/api/v1/auth/me`, { headers: { cookie: oldCookie } }));
    expect(meBeforeReset.status).toBe(200);

    // Reset request is anti-enumeration (same response for existing and non-existing email).
    const resetKnown = await handleResetRequest(ctx, makeJsonReq("/api/v1/auth/reset", { email: "rina@toko.id" }, { "x-real-ip": "10.0.0.2" }));
    const resetUnknown = await handleResetRequest(ctx, makeJsonReq("/api/v1/auth/reset", { email: "tidakada@toko.id" }, { "x-real-ip": "10.0.0.2" }));
    expect(resetKnown.status).toBe(200);
    expect(resetUnknown.status).toBe(200);
    expect(await resetKnown.json()).toEqual(await resetUnknown.json());

    const resetMsg = emailSender.outbox?.find((m) => m.purpose === "reset_password" && m.to === "rina@toko.id");
    expect(resetMsg).toBeDefined();
    expect(new URL(resetMsg!.url).pathname).toBe("/reset-password");
    const resetToken = extractTokenFromUrl(resetMsg!.url);

    // Confirm reset -> revokes old session & token cannot be reused.
    const confirm1 = await handleResetConfirm(ctx, makeJsonReq("/api/v1/auth/reset/confirm", { token: resetToken, newPassword: "NewPassword456!" }, { "x-real-ip": "10.0.0.2" }));
    expect(confirm1.status).toBe(200);

    const meAfterReset = await handleMe(ctx, new Request(`${ORIGIN}/api/v1/auth/me`, { headers: { cookie: oldCookie } }));
    expect(meAfterReset.status).toBe(401);

    const confirmReuse = await handleResetConfirm(ctx, makeJsonReq("/api/v1/auth/reset/confirm", { token: resetToken, newPassword: "AnotherPassword789!" }, { "x-real-ip": "10.0.0.2" }));
    expect(confirmReuse.status).toBe(400);

    const loginNew = await handleLogin(ctx, makeJsonReq("/api/v1/auth/login", { email: "rina@toko.id", password: "NewPassword456!" }, { "x-real-ip": "10.0.0.2" }));
    expect(loginNew.status).toBe(200);
  });

  it("enforces 404 cross-account isolation, admin role guard, and ALLOW_ILLUSTRATIVE_RULES on both publish and audit", async () => {
    const registerAndLogin = async (name: string, email: string, ip: string) => {
      await handleRegister(ctx, makeJsonReq("/api/v1/auth/register", { name, email, password: "Password123!" }, { "x-real-ip": ip }));
      const msg = [...(emailSender.outbox ?? [])].reverse().find((m) => m.purpose === "verify_email" && m.to === email);
      await handleVerifyEmail(ctx, new Request(`${ORIGIN}/api/v1/auth/verify-email?token=${encodeURIComponent(extractTokenFromUrl(msg!.url))}`));
      const res = await handleLogin(ctx, makeJsonReq("/api/v1/auth/login", { email, password: "Password123!" }, { "x-real-ip": ip }));
      return extractCookieHeader(res);
    };

    const cookieA = await registerAndLogin("User A", "usera@toko.id", "10.0.1.1");
    const cookieB = await registerAndLogin("User B", "userb@toko.id", "10.0.1.2");
    const cookieAdmin = await registerAndLogin("Admin", "admin@toko.id", "10.0.1.3");
    await client.db.update(users).set({ role: "admin" }).where(eq(users.email, "admin@toko.id"));

    const [userA] = await client.db.select().from(users).where(eq(users.email, "usera@toko.id"));
    const [userB] = await client.db.select().from(users).where(eq(users.email, "userb@toko.id"));
    const [shopA] = await client.db.insert(shops).values({ userId: userA!.id, platform: "shopee", category: "busana" }).returning();
    const [shopB] = await client.db.insert(shops).values({ userId: userB!.id, platform: "shopee", category: "kriya" }).returning();

    // User A can read Shop A, gets 404 (not 403) on Shop B.
    const readOwn = await handleGetOwnedShop(ctx, new Request(`${ORIGIN}/api/v1/shops/${shopA!.id}`, { headers: { cookie: cookieA } }), shopA!.id);
    const readOther = await handleGetOwnedShop(ctx, new Request(`${ORIGIN}/api/v1/shops/${shopB!.id}`, { headers: { cookie: cookieA } }), shopB!.id);
    expect(readOwn.status).toBe(200);
    expect(readOther.status).toBe(404);

    // User B cannot read Shop A -> 404.
    const readOtherB = await handleGetOwnedShop(ctx, new Request(`${ORIGIN}/api/v1/shops/${shopA!.id}`, { headers: { cookie: cookieB } }), shopA!.id);
    expect(readOtherB.status).toBe(404);

    // Seller cannot publish fee rules -> 403.
    const rulePayload = {
      platform: "shopee",
      feeType: "tarif_administrasi_persen",
      category: "demo_cat",
      rate: "8.0000",
      validFrom: "2026-10-25",
      version: 1,
      sourceUrl: "https://example.com/demo",
      isIllustrative: true,
      publish: true,
    };
    const sellerAttempt = await handleAdminCreateFeeRule(ctx, makeJsonReq("/api/v1/admin/fee-rules", rulePayload, { cookie: cookieA }));
    expect(sellerAttempt.status).toBe(403);

    // Admin blocked from publishing illustrative rule when ALLOW_ILLUSTRATIVE_RULES is not "true".
    const blockedIllustrative = await handleAdminCreateFeeRule(ctx, makeJsonReq("/api/v1/admin/fee-rules", rulePayload, { cookie: cookieAdmin }));
    expect(blockedIllustrative.status).toBe(403);

    // Allowed when ALLOW_ILLUSTRATIVE_RULES="true", and worker loader filters by that flag.
    const demoCtx: AuthServiceContext = { ...ctx, env: { ...baseEnv, ALLOW_ILLUSTRATIVE_RULES: "true" } };
    const allowedIllustrative = await handleAdminCreateFeeRule(demoCtx, makeJsonReq("/api/v1/admin/fee-rules", rulePayload, { cookie: cookieAdmin }));
    expect(allowedIllustrative.status).toBe(201);

    expect(await loadPublishedRulesForShop(client.db, "shopee", "demo_cat", false)).toHaveLength(0);
    expect(await loadPublishedRulesForShop(client.db, "shopee", "demo_cat", true)).toHaveLength(1);
  });

  it("enforces atomic concurrent rate limits, isolates victim account across IPs, and rejects foreign CSRF origin", async () => {
    // 10 concurrent reset requests for same (IP, email) -> atomically allows 5, blocks 5 with 429.
    const concurrent = await Promise.all(
      Array.from({ length: 10 }, () =>
        handleResetRequest(ctx, makeJsonReq("/api/v1/auth/reset", { email: "burst@toko.id" }, { "x-real-ip": "10.0.2.1" })),
      ),
    );
    const statuses = concurrent.map((r) => r.status);
    expect(statuses.filter((s) => s === 200)).toHaveLength(5);
    expect(statuses.filter((s) => s === 429)).toHaveLength(5);

    // 5 failed logins from attacker IP block only (attacker IP, victim email), not victim from another IP.
    for (let i = 0; i < 5; i += 1) {
      const fail = await handleLogin(ctx, makeJsonReq("/api/v1/auth/login", { email: "rina@toko.id", password: "WrongPassword" }, { "x-real-ip": "10.0.3.1" }));
      expect(fail.status).toBe(401);
    }
    const blockedAttacker = await handleLogin(ctx, makeJsonReq("/api/v1/auth/login", { email: "rina@toko.id", password: "NewPassword456!" }, { "x-real-ip": "10.0.3.1" }));
    expect(blockedAttacker.status).toBe(429);

    const victimOtherIp = await handleLogin(ctx, makeJsonReq("/api/v1/auth/login", { email: "rina@toko.id", password: "NewPassword456!" }, { "x-real-ip": "10.0.3.2" }));
    expect(victimOtherIp.status).toBe(200);

    // Foreign CSRF origin is rejected with 403.
    const csrfBad = await handleLogin(ctx, makeJsonReq("/api/v1/auth/login", { email: "rina@toko.id", password: "NewPassword456!" }, { origin: "https://evil.example", "x-real-ip": "10.0.3.2" }));
    expect(csrfBad.status).toBe(403);
  });

  it("verifies CSRF, per-IP & resend rate limits, logout, and 404 cross-account isolation directly through Next.js Route Handlers", async () => {
    // 1. CSRF rejection (foreign origin & missing origin/referer) across Route Handlers.
    const missingOriginReq = new Request(`${ORIGIN}/api/v1/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "10.0.4.1" },
      body: JSON.stringify({ email: "rina@toko.id", password: "NewPassword456!" }),
    });
    expect((await loginPost(missingOriginReq)).status).toBe(403);
    expect((await registerPost(makeJsonReq("/api/v1/auth/register", { name: "X", email: "x@toko.id", password: "Password123!" }, { origin: "https://evil.example", "x-real-ip": "10.0.4.1" }))).status).toBe(403);
    expect((await logoutPost(makeJsonReq("/api/v1/auth/logout", {}, { origin: "https://evil.example", "x-real-ip": "10.0.4.1" }))).status).toBe(403);
    expect((await resetPost(makeJsonReq("/api/v1/auth/reset", { email: "x@toko.id" }, { origin: "https://evil.example", "x-real-ip": "10.0.4.1" }))).status).toBe(403);
    expect((await resendVerifyPost(makeJsonReq("/api/v1/auth/resend-verification", { email: "x@toko.id" }, { origin: "https://evil.example", "x-real-ip": "10.0.4.1" }))).status).toBe(403);
    expect((await adminFeeRulePost(makeJsonReq("/api/v1/admin/fee-rules", {}, { origin: "https://evil.example", "x-real-ip": "10.0.4.1" }))).status).toBe(403);

    // 2. Resend-verification Route Handler counts all requests atomically (5 allowed, 6th 429).
    const resendBurst = await Promise.all(
      Array.from({ length: 6 }, () =>
        resendVerifyPost(makeJsonReq("/api/v1/auth/resend-verification", { email: "resend@toko.id" }, { "x-real-ip": "10.0.4.2" })),
      ),
    );
    expect(resendBurst.filter((r) => r.status === 200)).toHaveLength(5);
    expect(resendBurst.filter((r) => r.status === 429)).toHaveLength(1);

    // 3. Per-IP limit across 21 distinct emails on register Route Handler -> 20 allowed, 21st 429.
    let allowedCount = 0;
    let blockedCount = 0;
    for (let i = 0; i < 21; i += 1) {
      const res = await registerPost(makeJsonReq("/api/v1/auth/register", { name: `U${i}`, email: `spray${i}@toko.id`, password: "Password123!" }, { "x-real-ip": "10.0.4.9" }));
      if (res.status === 200) allowedCount += 1;
      else if (res.status === 429) blockedCount += 1;
    }
    expect(allowedCount).toBe(20);
    expect(blockedCount).toBe(1);

    // 4. Cross-account 404 & logout through Route Handlers.
    const loginRes = await loginPost(makeJsonReq("/api/v1/auth/login", { email: "usera@toko.id", password: "Password123!" }, { "x-real-ip": "10.0.4.5" }));
    expect(loginRes.status).toBe(200);
    const cookieA = extractCookieHeader(loginRes);

    const [userA] = await client.db.select().from(users).where(eq(users.email, "usera@toko.id"));
    const [userB] = await client.db.select().from(users).where(eq(users.email, "userb@toko.id"));
    const [shopA] = await client.db.select().from(shops).where(eq(shops.userId, userA!.id));
    const [shopB] = await client.db.select().from(shops).where(eq(shops.userId, userB!.id));

    expect((await shopGet(new Request(`${ORIGIN}/api/v1/shops/${shopA!.id}`, { headers: { cookie: cookieA } }), { params: Promise.resolve({ id: shopA!.id }) })).status).toBe(200);
    expect((await shopGet(new Request(`${ORIGIN}/api/v1/shops/${shopB!.id}`, { headers: { cookie: cookieA } }), { params: Promise.resolve({ id: shopB!.id }) })).status).toBe(404);

    expect((await meGet(new Request(`${ORIGIN}/api/v1/auth/me`, { headers: { cookie: cookieA } }))).status).toBe(200);
    const outRes = await logoutPost(makeJsonReq("/api/v1/auth/logout", {}, { cookie: cookieA, "x-real-ip": "10.0.4.5" }));
    expect(outRes.status).toBe(200);
    expect((await meGet(new Request(`${ORIGIN}/api/v1/auth/me`, { headers: { cookie: cookieA } }))).status).toBe(401);
  });
});
