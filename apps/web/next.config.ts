import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";
import { buildGlobalSecurityHeaders } from "./src/server/security/headers";

const rootEnvPath = path.resolve(process.cwd(), "../../.env");
if (fs.existsSync(rootEnvPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(rootEnvPath);
}

const nextConfig: NextConfig = {
  transpilePackages: ["@cek-potongan/db", "@cek-potongan/audit-engine", "@cek-potongan/worker"],
  async headers() {
    const isProd = process.env["NODE_ENV"] === "production";
    return [
      { source: "/:path*", headers: buildGlobalSecurityHeaders(isProd) },
      { source: "/verify-email", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      { source: "/reset-password", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
  webpack(config) {
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js"],
      ".mjs": [".mts", ".mjs"],
    };
    return config;
  },
};

export default nextConfig;
