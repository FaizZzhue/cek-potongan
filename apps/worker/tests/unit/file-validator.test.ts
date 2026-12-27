import { describe, expect, it } from "vitest";
import { validateFileBeforeRead } from "../../src/parser/file-validator.js";
import { MAX_FILE_SIZE_BYTES } from "../../src/parser/types.js";

describe("file-validator", () => {
  it("rejects files larger than 10 MB before reading contents", () => {
    const oversized = new Uint8Array(MAX_FILE_SIZE_BYTES + 1);
    const result = validateFileBeforeRead("laporan.xlsx", oversized);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("FILE_TOO_LARGE");
      expect(result.message).toContain("10 MB");
    }
  });

  it("rejects unsupported extensions and empty files", () => {
    const unsupported = validateFileBeforeRead("laporan.pdf", new Uint8Array([1, 2, 3]));
    expect(unsupported.ok).toBe(false);
    if (!unsupported.ok) expect(unsupported.code).toBe("UNSUPPORTED_FILE_TYPE");

    const empty = validateFileBeforeRead("laporan.csv", new Uint8Array(0));
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.code).toBe("CORRUPTED_FILE");
  });

  it("rejects corrupted xlsx without ZIP header and binary csv with null bytes", () => {
    const fakeXlsx = validateFileBeforeRead("rusak.xlsx", new TextEncoder().encode("bukan zip valid"));
    expect(fakeXlsx.ok).toBe(false);
    if (!fakeXlsx.ok) expect(fakeXlsx.code).toBe("CORRUPTED_FILE");

    const binaryCsv = validateFileBeforeRead("rusak.csv", new Uint8Array([0x41, 0x00, 0x42]));
    expect(binaryCsv.ok).toBe(false);
    if (!binaryCsv.ok) expect(binaryCsv.code).toBe("CORRUPTED_FILE");
  });
});
