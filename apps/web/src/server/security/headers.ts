export interface SecurityHeaderEntry {
  readonly key: string;
  readonly value: string;
}

export function buildContentSecurityPolicy(isProduction: boolean = true): string {
  // Next.js `next dev` requires 'unsafe-eval' for webpack eval-source-map / Fast Refresh.
  const scriptSrc = isProduction ? "script-src 'self' 'unsafe-inline'" : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";
  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function buildGlobalSecurityHeaders(isProduction: boolean): SecurityHeaderEntry[] {
  const headers: SecurityHeaderEntry[] = [
    { key: "Content-Security-Policy", value: buildContentSecurityPolicy(isProduction) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ];
  if (isProduction) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" });
  }
  return headers;
}
