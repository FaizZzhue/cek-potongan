import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { verifyXlsxDecompressionBounds } from "../../src/parser/zip-guard.js";

function buildSpoofedZip(entryName: string, payload: Buffer, spoofedUncompressedSize: number): Uint8Array {
  const nameBuf = Buffer.from(entryName, "utf8");
  const compressed = deflateRawSync(payload);

  const lfh = Buffer.alloc(30 + nameBuf.length);
  lfh.writeUInt32LE(0x04034b50, 0);
  lfh.writeUInt16LE(20, 4);
  lfh.writeUInt16LE(0, 6);
  lfh.writeUInt16LE(8, 8);
  lfh.writeUInt32LE(0, 14);
  lfh.writeUInt32LE(compressed.length, 18);
  lfh.writeUInt32LE(spoofedUncompressedSize, 22);
  lfh.writeUInt16LE(nameBuf.length, 26);
  lfh.writeUInt16LE(0, 28);
  nameBuf.copy(lfh, 30);

  const cdOffset = lfh.length + compressed.length;
  const cd = Buffer.alloc(46 + nameBuf.length);
  cd.writeUInt32LE(0x02014b50, 0);
  cd.writeUInt16LE(20, 4);
  cd.writeUInt16LE(20, 6);
  cd.writeUInt16LE(0, 8);
  cd.writeUInt16LE(8, 10);
  cd.writeUInt32LE(0, 16);
  cd.writeUInt32LE(compressed.length, 20);
  cd.writeUInt32LE(spoofedUncompressedSize, 24);
  cd.writeUInt16LE(nameBuf.length, 28);
  cd.writeUInt16LE(0, 30);
  cd.writeUInt16LE(0, 32);
  cd.writeUInt32LE(0, 42);
  nameBuf.copy(cd, 46);

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(cdOffset, 16);

  return new Uint8Array(Buffer.concat([lfh, compressed, cd, eocd]));
}

describe("zip-guard streaming decompression protection", () => {
  it("rejects a tiny zip-bomb whose ZIP headers lie about uncompressed size", async () => {
    const hugePayload = Buffer.alloc(2 * 1024 * 1024, "A"); // 2 MB of 'A' compresses to ~2 KB
    const spoofedZip = buildSpoofedZip("xl/worksheets/sheet1.xml", hugePayload, 10);
    expect(spoofedZip.byteLength).toBeLessThan(10_000);

    const res = await verifyXlsxDecompressionBounds(spoofedZip, { maxUncompressedBytes: 512 * 1024 });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("FILE_TOO_LARGE");
  });

  it("allows valid deflated entries within actual decompressed byte limit", async () => {
    const smallPayload = Buffer.from("<worksheet><sheetData/></worksheet>", "utf8");
    const zip = buildSpoofedZip("xl/worksheets/sheet1.xml", smallPayload, smallPayload.length);
    const res = await verifyXlsxDecompressionBounds(zip, { maxUncompressedBytes: 64 * 1024 });
    expect(res).toEqual({ ok: true, actualUncompressedBytes: smallPayload.length, entries: 1 });
  });
});
