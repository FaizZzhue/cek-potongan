import { describe, expect, it } from "vitest";
import { isIllustrativeRulesAllowed, validateProductionStartupConfig } from "../../src/server/config.js";
import { resolveClientIp } from "../../src/server/security/client-ip.js";
import { isCsrfOriginValid } from "../../src/server/security/csrf.js";

describe("apps/web security config, client IP, CSRF, and illustrative flag", () => {
  it("fails fast in production when email sender or trusted proxy is missing", () => {
    expect(() => validateProductionStartupConfig({ NODE_ENV: "production", BETTER_AUTH_SECRET: "x".repeat(32) })).toThrow(/email/i);
    expect(() =>
      validateProductionStartupConfig({ NODE_ENV: "production", BETTER_AUTH_SECRET: "x".repeat(32), SMTP_URL: "smtp://mail" }),
    ).toThrow(/proxy/i);
    expect(() =>
      validateProductionStartupConfig({
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: "x".repeat(32),
        SMTP_URL: "smtp://mail",
        TRUSTED_IP_HEADER: "x-real-ip",
      }),
    ).not.toThrow();
  });

  it("never collapses all production users to one IP and reads rightmost trusted proxy hop", () => {
    const prodNoProxy = resolveClientIp(new Headers({ "x-forwarded-for": "1.2.3.4" }), { NODE_ENV: "production" });
    expect(prodNoProxy.ok).toBe(false);

    const trustedHeader = resolveClientIp(new Headers({ "x-real-ip": "203.0.113.10" }), {
      NODE_ENV: "production",
      TRUSTED_IP_HEADER: "x-real-ip",
    });
    expect(trustedHeader).toEqual({ ok: true, ip: "203.0.113.10" });

    // Spoofed left-most entry is ignored when TRUSTED_PROXY_COUNT=1.
    const xff = resolveClientIp(new Headers({ "x-forwarded-for": "9.9.9.9, 198.51.100.42" }), {
      NODE_ENV: "production",
      TRUSTED_PROXY_COUNT: "1",
    });
    expect(xff).toEqual({ ok: true, ip: "198.51.100.42" });
  });

  it("validates CSRF origin on mutating requests and defaults ALLOW_ILLUSTRATIVE_RULES to false", () => {
    const validReq = new Request("http://localhost:3000/api/v1/auth/login", { method: "POST", headers: { origin: "http://localhost:3000" } });
    const badReq = new Request("http://localhost:3000/api/v1/auth/login", { method: "POST", headers: { origin: "https://evil.example" } });
    expect(isCsrfOriginValid(validReq, { APP_ORIGIN: "http://localhost:3000" })).toBe(true);
    expect(isCsrfOriginValid(badReq, { APP_ORIGIN: "http://localhost:3000" })).toBe(false);

    expect(isIllustrativeRulesAllowed({})).toBe(false);
    expect(isIllustrativeRulesAllowed({ ALLOW_ILLUSTRATIVE_RULES: "true" })).toBe(true);
  });
});
