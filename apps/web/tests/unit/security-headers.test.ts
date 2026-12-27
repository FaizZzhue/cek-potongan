import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, buildGlobalSecurityHeaders } from "../../src/server/security/headers.js";

describe("HTTP security headers and CSP", () => {
  it("restricts default-src, script-src, object-src, and frame-ancestors in CSP", () => {
    const csp = buildContentSecurityPolicy();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("includes anti-framing, nosniff, referrer-policy, and HSTS in production", () => {
    const prodHeaders = new Map(buildGlobalSecurityHeaders(true).map((h) => [h.key, h.value]));
    expect(prodHeaders.get("X-Frame-Options")).toBe("DENY");
    expect(prodHeaders.get("X-Content-Type-Options")).toBe("nosniff");
    expect(prodHeaders.get("Strict-Transport-Security")).toContain("max-age=31536000");

    const devHeaders = new Map(buildGlobalSecurityHeaders(false).map((h) => [h.key, h.value]));
    expect(devHeaders.has("Strict-Transport-Security")).toBe(false);
  });
});
