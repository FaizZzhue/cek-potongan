export type EnvRecord = Readonly<Record<string, string | undefined>>;

export function isIllustrativeRulesAllowed(env: EnvRecord = process.env): boolean {
  return env["ALLOW_ILLUSTRATIVE_RULES"] === "true";
}

export function getAppOrigin(env: EnvRecord = process.env): string {
  const raw = env["APP_ORIGIN"] ?? env["BETTER_AUTH_URL"] ?? "http://localhost:3000";
  return new URL(raw).origin;
}

export function validateProductionStartupConfig(env: EnvRecord = process.env): void {
  if (env["NODE_ENV"] !== "production") return;

  if (!env["BETTER_AUTH_SECRET"] || env["BETTER_AUTH_SECRET"].trim().length < 32) {
    throw new Error("BETTER_AUTH_SECRET minimal 32 karakter wajib diatur di produksi.");
  }

  const hasEmailProvider = Boolean(env["SMTP_URL"]?.trim() || env["RESEND_API_KEY"]?.trim());
  if (!hasEmailProvider) {
    throw new Error("Pengirim email (SMTP_URL atau RESEND_API_KEY) wajib dikonfigurasi di produksi.");
  }

  const hasTrustedHeader = Boolean(env["TRUSTED_IP_HEADER"]?.trim());
  const proxyCount = Number.parseInt(env["TRUSTED_PROXY_COUNT"] ?? "0", 10);
  if (!hasTrustedHeader && (!Number.isInteger(proxyCount) || proxyCount < 1)) {
    throw new Error("Reverse proxy tepercaya (TRUSTED_IP_HEADER atau TRUSTED_PROXY_COUNT >= 1) wajib dikonfigurasi di produksi.");
  }
}
