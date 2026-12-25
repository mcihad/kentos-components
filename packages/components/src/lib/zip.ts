/*
 * ZIP archives without a library, for the files that are ZIP archives inside:
 * Excel workbooks and OpenOffice documents (lib/table-file). The browser packs
 * each entry itself (CompressionStream); an old one stores it unpacked, which
 * every program opens too. `unzip` reads one that somebody brings.
 */

/** A file inside an archive. */
export type ZipEntry = {
  /** Its path in the archive, with "/" between folders. */
  name: string;
  content: string | Uint8Array<ArrayBuffer>;
  /** Kept as it is instead of packed: the first entry of an OpenOffice document names its type this way. */
  stored?: boolean;
};

const table = new Uint32Array(256).map((_, at) => {
  let value = at;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  return value;
});

/** The CRC-32 of bytes, which a ZIP archive keeps of each entry. */
export function crc32(bytes: Uint8Array): number {
  let value = 0xffffffff;
  for (const byte of bytes) value = (table[(value ^ byte) & 0xff] as number) ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  if (typeof CompressionStream === "undefined") return null;
  try {
    const packed = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(packed).arrayBuffer());
  } catch {
    // A browser that packs, but not in this format.
    return null;
  }
}

/** Date and time as MS-DOS keeps them: local time, in steps of two seconds, from 1980 on. */
function dosTime(at: Date): { time: number; date: number } {
  return {
    time: (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1),
    date: (Math.max(0, at.getFullYear() - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate(),
  };
}

const tooLarge = () => new Error("Arşivdeki dosya çok büyük.");
const damaged = () => new Error("Arşiv bozuk, içindeki dosya açılamıyor.");

/** Unpacks bytes, and stops at the limit: the size that an archive says need not be true. */
async function inflate(bytes: Uint8Array<ArrayBuffer>, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read().catch(() => {
      throw damaged();
    });
    if (done) break;
    size += value.length;
    if (size > limit) {
      void reader.cancel().catch(() => undefined);
      throw tooLarge();
    }
    parts.push(value);
  }
  const whole = new Uint8Array(size);
  let to = 0;
  for (const part of parts) {
    whole.set(part, to);
    to += part.length;
  }
  return whole;
}

const deflated = 8;
/** Entry names are UTF-8. */
const utf8 = 0x0800;

/** Packs files into one ZIP archive, in their order. */
export async function zip(entries: readonly ZipEntry[], at = new Date()): Promise<Uint8Array<ArrayBuffer>> {
  const encoder = new TextEncoder();
  const { time, date } = dosTime(at);
  const files = await Promise.all(
    entries.map(async ({ name, content, stored }) => {
      const bytes = typeof content === "string" ? encoder.encode(content) : content;
      const packed = stored ? null : await deflate(bytes);
      return {
        name: encoder.encode(name),
        body: packed ?? bytes,
        method: packed ? deflated : 0,
        crc: crc32(bytes),
        size: bytes.length,
      };
    }),
  );

  const parts: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const { name, body, method, crc, size } of files) {
    // The fields that an entry and its line in the directory share, from "version needed" to the length of the name.
    const shared = (view: DataView, start: number) => {
      view.setUint16(start, 20, true);
      view.setUint16(start + 2, utf8, true);
      view.setUint16(start + 4, method, true);
      view.setUint16(start + 6, time, true);
      view.setUint16(start + 8, date, true);
      view.setUint32(start + 10, crc, true);
      view.setUint32(start + 14, body.length, true);
      view.setUint32(start + 18, size, true);
      view.setUint16(start + 22, name.length, true);
    };
    const head = new Uint8Array(30);
    const local = new DataView(head.buffer);
    local.setUint32(0, 0x04034b50, true);
    shared(local, 4);
    parts.push(head, name, body);

    const line = new Uint8Array(46);
    const central = new DataView(line.buffer);
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    shared(central, 6);
    central.setUint32(42, offset, true);
    directory.push(line, name);
    offset += head.length + name.length + body.length;
  }

  const end = new Uint8Array(22);
  const last = new DataView(end.buffer);
  last.setUint32(0, 0x06054b50, true);
  last.setUint16(8, files.length, true);
  last.setUint16(10, files.length, true);
  last.setUint32(
    12,
    directory.reduce((sum, part) => sum + part.length, 0),
    true,
  );
  last.setUint32(16, offset, true);

  const all = [...parts, ...directory, end];
  const archive = new Uint8Array(all.reduce((sum, part) => sum + part.length, 0));
  let to = 0;
  for (const part of all) {
    archive.set(part, to);
    to += part.length;
  }
  return archive;
}

/** A file that `unzip` found. */
export type UnzippedFile = {
  /** Its path in the archive. */
  name: string;
  /** Unpacks it. Fails when the archive is damaged, or the file is larger than the limit. */
  bytes: () => Promise<Uint8Array<ArrayBuffer>>;
};

/** The largest file that `unzip` unpacks, unless told otherwise: a small archive can hold a file that fills the memory. */
const unpackLimit = 100 * 1024 * 1024;

/**
 * The files of a ZIP archive, without its folders; each is unpacked when it is asked for. `null` when the bytes are no
 * archive. One with a password or of the 64-bit kind is not read.
 */
export function unzip(archive: Uint8Array<ArrayBuffer>, limit = unpackLimit): UnzippedFile[] | null {
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  // The directory is found from the end, before which a comment of up to 64 kB may stand.
  let end = archive.length - 22;
  const first = Math.max(0, end - 0xffff);
  while (end >= first && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < first) return null;
  const files: UnzippedFile[] = [];
  const decoder = new TextDecoder();
  try {
    let at = view.getUint32(end + 16, true);
    for (let left = view.getUint16(end + 10, true); left > 0; left--) {
      if (view.getUint32(at, true) !== 0x02014b50) return null;
      const locked = (view.getUint16(at + 8, true) & 1) === 1;
      const method = view.getUint16(at + 10, true);
      const packed = view.getUint32(at + 20, true);
      const size = view.getUint32(at + 24, true);
      const nameLength = view.getUint16(at + 28, true);
      const local = view.getUint32(at + 42, true);
      const name = decoder.decode(archive.subarray(at + 46, at + 46 + nameLength));
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
      if (name.endsWith("/")) continue;
      files.push({
        name,
        bytes: async () => {
          if (locked || (method !== 0 && method !== deflated))
            throw new Error("Arşiv bu biçimde açılamıyor.");
          if (size > limit) throw tooLarge();
          if (local + 30 > archive.length) throw damaged();
          const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
          const body = archive.slice(start, start + packed);
          if (body.length < packed) throw damaged();
          return method === deflated ? inflate(body, limit) : body;
        },
      });
    }
  } catch (error) {
    // The directory points outside the file.
    if (error instanceof RangeError) return null;
    throw error;
  }
  return files;
}
