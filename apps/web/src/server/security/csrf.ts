import { getAppOrigin, type EnvRecord } from "../config.js";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isCsrfOriginValid(request: Request, env: EnvRecord = process.env): boolean {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) return true;

  const expectedOrigin = getAppOrigin(env);
  const originHeader = request.headers.get("origin");
  if (originHeader) {
    return originHeader === expectedOrigin;
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader) {
    try {
      return new URL(refererHeader).origin === expectedOrigin;
    } catch {
      return false;
    }
  }

  return false;
}
