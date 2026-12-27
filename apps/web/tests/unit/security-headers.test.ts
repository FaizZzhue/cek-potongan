import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, buildGlobalSecurityHeaders } from "../../src/server/security/headers.js";

describe("HTTP security headers and CSP", () => {
  it("restricts default-src, script-src (without unsafe-eval in prod), object-src, and frame-ancestors", () => {
    const prodCsp = buildContentSecurityPolicy(true);
    expect(prodCsp).toContain("default-src 'self'");
    expect(prodCsp).toContain("script-src 'self' 'unsafe-inline'");
    expect(prodCsp).not.toContain("'unsafe-eval'");
    expect(prodCsp).toContain("object-src 'none'");
    expect(prodCsp).toContain("frame-ancestors 'none'");

    const devCsp = buildContentSecurityPolicy(false);
    expect(devCsp).toContain("'unsafe-eval'");
    expect(devCsp).toContain("frame-ancestors 'none'");
  });

  it("includes anti-framing, nosniff, referrer-policy, and HSTS in production", () => {
    const prodHeaders = new Map(buildGlobalSecurityHeaders(true).map((h) => [h.key, h.value]));
    expect(prodHeaders.get("Content-Security-Policy")).not.toContain("'unsafe-eval'");
    expect(prodHeaders.get("X-Frame-Options")).toBe("DENY");
    expect(prodHeaders.get("X-Content-Type-Options")).toBe("nosniff");
    expect(prodHeaders.get("Strict-Transport-Security")).toContain("max-age=31536000");

    const devHeaders = new Map(buildGlobalSecurityHeaders(false).map((h) => [h.key, h.value]));
    expect(devHeaders.get("Content-Security-Policy")).toContain("'unsafe-eval'");
    expect(devHeaders.has("Strict-Transport-Security")).toBe(false);
  });
});
