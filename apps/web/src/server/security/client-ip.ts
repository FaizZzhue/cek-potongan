import type { EnvRecord } from "../config.js";

export type ClientIpResult =
  | { readonly ok: true; readonly ip: string }
  | { readonly ok: false; readonly code: "PROXY_IP_REQUIRED"; readonly message: string };

// Next.js App Router NextRequest cannot read socket remoteAddress without a custom server.
// In production, require a trusted reverse proxy that overwrites TRUSTED_IP_HEADER or appends to X-Forwarded-For.
export function resolveClientIp(headers: Headers, env: EnvRecord = process.env): ClientIpResult {
  const trustedHeader = env["TRUSTED_IP_HEADER"]?.trim().toLowerCase();
  if (trustedHeader) {
    const value = headers.get(trustedHeader)?.trim();
    if (value) return { ok: true, ip: value };
    if (env["NODE_ENV"] === "production") {
      return { ok: false, code: "PROXY_IP_REQUIRED", message: "Header IP klien dari reverse proxy tepercaya tidak ditemukan." };
    }
    return { ok: true, ip: "127.0.0.1" };
  }

  const proxyCount = Number.parseInt(env["TRUSTED_PROXY_COUNT"] ?? "0", 10);
  if (Number.isInteger(proxyCount) && proxyCount >= 1) {
    const xff = headers.get("x-forwarded-for");
    if (xff) {
      const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
      const target = parts[parts.length - proxyCount];
      if (target) return { ok: true, ip: target };
    }
    if (env["NODE_ENV"] === "production") {
      return { ok: false, code: "PROXY_IP_REQUIRED", message: "Header X-Forwarded-For dari reverse proxy tepercaya tidak ditemukan." };
    }
    return { ok: true, ip: "127.0.0.1" };
  }

  if (env["NODE_ENV"] === "production") {
    return { ok: false, code: "PROXY_IP_REQUIRED", message: "Reverse proxy tepercaya belum dikonfigurasi untuk membaca IP klien." };
  }
  return { ok: true, ip: "127.0.0.1" };
}
