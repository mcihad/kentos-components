import { afterEach, describe, expect, it, vi } from "vitest";
import { crc32, zip } from "./zip";

type Read = { name: string; stored: boolean; text: string };

/** Reads an archive back by its directory, as a program that opens the file does. */
async function unzip(archive: Uint8Array<ArrayBuffer>): Promise<Read[]> {
  const view = new DataView(archive.buffer);
  const decode = (from: number, length: number) =>
    new TextDecoder().decode(archive.subarray(from, from + length));
  const end = archive.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const files: Read[] = [];
  let at = view.getUint32(end + 16, true);
  for (let i = 0; i < view.getUint16(end + 10, true); i++) {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const method = view.getUint16(at + 10, true);
    const packed = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    expect(view.getUint32(local, true)).toBe(0x04034b50);
    const start = local + 30 + view.getUint16(local + 26, true);
    const body = archive.slice(start, start + packed);
    const bytes =
      method === 0
        ? body
        : new Uint8Array(
            await new Response(
              new Blob([body]).stream().pipeThrough(new DecompressionStream("deflate-raw")),
            ).arrayBuffer(),
          );
    expect(crc32(bytes)).toBe(view.getUint32(at + 16, true));
    expect(bytes.length).toBe(view.getUint32(at + 24, true));
    files.push({
      name: decode(at + 46, nameLength),
      stored: method === 0,
      text: new TextDecoder().decode(bytes),
    });
    at += 46 + nameLength;
  }
  return files;
}

afterEach(() => vi.unstubAllGlobals());

describe("zip", () => {
  it("packs files that read back as they were, in their order", async () => {
    const long = "Örnek Belediyesi ".repeat(500);
    const archive = await zip([
      { name: "mimetype", content: "text/plain", stored: true },
      { name: "klasör/ğüşıöç.txt", content: long },
    ]);
    expect(await unzip(archive)).toEqual([
      { name: "mimetype", stored: true, text: "text/plain" },
      { name: "klasör/ğüşıöç.txt", stored: false, text: long },
    ]);
    expect(archive.length).toBeLessThan(long.length / 10);
  });

  it("stores the files unpacked where the browser cannot pack them", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    expect(await unzip(await zip([{ name: "a.txt", content: "a" }]))).toEqual([
      { name: "a.txt", stored: true, text: "a" },
    ]);
  });

  it("computes the CRC-32 that every ZIP program computes", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
});
