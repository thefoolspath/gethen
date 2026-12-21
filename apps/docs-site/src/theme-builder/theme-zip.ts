const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const maximumArchiveBytes = 2_000_000;
const maximumFiles = 32;

function crc32(bytes: Uint8Array): number {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  return (value ^ 0xffffffff) >>> 0;
}

function write16(view: DataView, offset: number, value: number): void { view.setUint16(offset, value, true); }
function write32(view: DataView, offset: number, value: number): void { view.setUint32(offset, value, true); }
function read16(view: DataView, offset: number): number { return view.getUint16(offset, true); }
function read32(view: DataView, offset: number): number { return view.getUint32(offset, true); }

function concat(chunks: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
  return result;
}

function validPath(path: string): boolean {
  return path.length > 0 && path.length <= 180 && !path.startsWith("/") && !path.includes("\\")
    && path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

export function createThemeZip(files: Readonly<Record<string, string>>): Uint8Array<ArrayBuffer> {
  const entries = Object.entries(files);
  if (entries.length === 0 || entries.length > maximumFiles) throw new Error("Invalid number of theme files.");
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [path, content] of entries) {
    if (!validPath(path)) throw new Error(`Invalid theme file path: ${path}`);
    const name = encoder.encode(path);
    const bytes = encoder.encode(content);
    const checksum = crc32(bytes);
    const localHeader = new Uint8Array(30 + name.length);
    const lv = new DataView(localHeader.buffer);
    write32(lv, 0, 0x04034b50); write16(lv, 4, 20); write16(lv, 6, 0x800);
    write16(lv, 8, 0); write32(lv, 14, checksum); write32(lv, 18, bytes.length);
    write32(lv, 22, bytes.length); write16(lv, 26, name.length);
    localHeader.set(name, 30);
    local.push(localHeader, bytes);
    const centralHeader = new Uint8Array(46 + name.length);
    const cv = new DataView(centralHeader.buffer);
    write32(cv, 0, 0x02014b50); write16(cv, 4, 20); write16(cv, 6, 20);
    write16(cv, 8, 0x800); write16(cv, 10, 0); write32(cv, 16, checksum);
    write32(cv, 20, bytes.length); write32(cv, 24, bytes.length);
    write16(cv, 28, name.length); write32(cv, 42, offset);
    centralHeader.set(name, 46);
    central.push(centralHeader);
    offset += localHeader.length + bytes.length;
  }
  const directory = concat(central);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  write32(ev, 0, 0x06054b50); write16(ev, 8, entries.length); write16(ev, 10, entries.length);
  write32(ev, 12, directory.length); write32(ev, 16, offset);
  const archive = concat([...local, directory, end]);
  if (archive.length > maximumArchiveBytes) throw new Error("Theme archive is too large.");
  return archive;
}

export async function readThemeZip(input: ArrayBuffer): Promise<Record<string, string>> {
  const bytes = new Uint8Array(input);
  if (bytes.length > maximumArchiveBytes) throw new Error("Theme archive is too large.");
  const view = new DataView(input);
  let end = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset--) {
    if (read32(view, offset) === 0x06054b50) { end = offset; break; }
  }
  if (end < 0) throw new Error("Invalid ZIP archive.");
  const count = read16(view, end + 10);
  if (count > maximumFiles) throw new Error("Too many files in theme archive.");
  let cursor = read32(view, end + 16);
  const files: Record<string, string> = Object.create(null) as Record<string, string>;
  let totalSize = 0;
  for (let index = 0; index < count; index++) {
    if (cursor + 46 > bytes.length || read32(view, cursor) !== 0x02014b50) throw new Error("Invalid ZIP directory.");
    const method = read16(view, cursor + 10);
    const checksum = read32(view, cursor + 16);
    const compressedSize = read32(view, cursor + 20);
    const plainSize = read32(view, cursor + 24);
    const nameSize = read16(view, cursor + 28);
    const extraSize = read16(view, cursor + 30);
    const commentSize = read16(view, cursor + 32);
    const localOffset = read32(view, cursor + 42);
    const path = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameSize));
    if (!validPath(path) || Object.hasOwn(files, path)) throw new Error(`Invalid theme file path: ${path}`);
    totalSize += plainSize;
    if (totalSize > maximumArchiveBytes) throw new Error("Theme archive expands beyond the size limit.");
    if (localOffset + 30 > bytes.length || read32(view, localOffset) !== 0x04034b50) throw new Error("Invalid ZIP entry.");
    const dataStart = localOffset + 30 + read16(view, localOffset + 26) + read16(view, localOffset + 28);
    if (dataStart + compressedSize > bytes.length) throw new Error("Truncated ZIP entry.");
    let plain = bytes.slice(dataStart, dataStart + compressedSize);
    if (method === 8) {
      if (typeof DecompressionStream === "undefined") throw new Error("Compressed ZIP import is unavailable in this browser.");
      const stream = new Blob([plain]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      plain = new Uint8Array(await new Response(stream).arrayBuffer());
    } else if (method !== 0) throw new Error("Unsupported ZIP compression method.");
    if (plain.length !== plainSize || crc32(plain) !== checksum) throw new Error(`Corrupt ZIP entry: ${path}`);
    files[path] = decoder.decode(plain);
    cursor += 46 + nameSize + extraSize + commentSize;
  }
  return files;
}
