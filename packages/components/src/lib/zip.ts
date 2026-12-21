/*
 * ZIP archives without a library, for the files that are ZIP archives inside:
 * Excel workbooks and OpenOffice documents (lib/table-file). The browser packs
 * each entry itself (CompressionStream); an old one stores it unpacked, which
 * every program opens too.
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
