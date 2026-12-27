import { describe, expect, it } from "vitest";
import { handleHealthCheck } from "../../src/server/health.js";

describe("GET /api/v1/health handler", () => {
  it("returns 200 with db ok and illustrativeMode flag when PostgreSQL responds", async () => {
    const resProd = await handleHealthCheck({ async queryDb() {}, env: { ALLOW_ILLUSTRATIVE_RULES: "false" } });
    expect(resProd.status).toBe(200);
    expect(await resProd.json()).toEqual({ status: "ok", db: "ok", illustrativeMode: false });

    const resDemo = await handleHealthCheck({ async queryDb() {}, env: { ALLOW_ILLUSTRATIVE_RULES: "true" } });
    expect(resDemo.status).toBe(200);
    expect(await resDemo.json()).toEqual({ status: "ok", db: "ok", illustrativeMode: true });
  });

  it("returns 503 without leaking internal error details when database is unreachable", async () => {
    const res = await handleHealthCheck({
      async queryDb() {
        throw new Error("password authentication failed for secret_user");
      },
    });
    expect(res.status).toBe(503);
    const body = (await res.json()) as { status: string; db: string };
    expect(body).toEqual({ status: "error", db: "unreachable" });
    expect(JSON.stringify(body)).not.toContain("secret_user");
  });
});
