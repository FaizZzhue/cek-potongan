import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveWorkerCliConfig } from "../../src/cli.js";

describe("worker CLI startup configuration", () => {
  it("fails fast when DATABASE_URL or TEMP_UPLOAD_DIR is missing", () => {
    expect(() => resolveWorkerCliConfig({ TEMP_UPLOAD_DIR: ".tmp/uploads" })).toThrow(/DATABASE_URL/);
    expect(() => resolveWorkerCliConfig({ DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/db" })).toThrow(/TEMP_UPLOAD_DIR/);
    expect(() => resolveWorkerCliConfig({ DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/db", TEMP_UPLOAD_DIR: ".tmp/uploads", WORKER_POLL_INTERVAL_SECONDS: "0.1" })).toThrow(/WORKER_POLL_INTERVAL_SECONDS/);
  });

  it("resolves relative TEMP_UPLOAD_DIR against repository root consistently", () => {
    const repoRoot = path.resolve("C:/project-root");
    const cfg = resolveWorkerCliConfig({ DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/db", TEMP_UPLOAD_DIR: ".tmp/uploads", WORKER_POLL_INTERVAL_SECONDS: "0.5" }, repoRoot);
    expect(cfg.tempDir).toBe(path.resolve(repoRoot, ".tmp/uploads"));
    expect(cfg.pollingIntervalSeconds).toBe(0.5);
  });
});
