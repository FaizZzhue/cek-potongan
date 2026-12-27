import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveSafeTempFilePath, TEMP_FILE_MAX_AGE_MS } from "../../src/jobs/temp-files.js";

describe("temp-files path safety and threshold", () => {
  it("uses 23-hour cleanup threshold so files never exceed 24 hours", () => {
    expect(TEMP_FILE_MAX_AGE_MS).toBe(23 * 60 * 60 * 1000);
  });

  it("validates filePath stays strictly inside tempDir", () => {
    const tempDir = path.resolve("tmp-test-dir");
    expect(resolveSafeTempFilePath(tempDir, path.join(tempDir, "abc.xlsx"))).toBe(path.join(tempDir, "abc.xlsx"));
    expect(resolveSafeTempFilePath(tempDir, path.join(tempDir, "..", "secret.xlsx"))).toBeNull();
    expect(resolveSafeTempFilePath(tempDir, tempDir)).toBeNull();
    expect(resolveSafeTempFilePath(tempDir, path.resolve("other-dir", "a.xlsx"))).toBeNull();
  });
});
