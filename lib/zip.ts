/**
 * Reads files out of a .zip in the browser, without a library. Only the parts asked for are
 * read, so a zip of several gigabytes (an Instagram export with its videos) never has to fit
 * in memory. Covers what real zips use: stored and deflated files, and the zip64 records
 * that big ones have. Encrypted zips aren't read.
 */

const END = 0x06054b50;
const END64_LOCATOR = 0x07064b50;
const END64 = 0x06064b50;
const ENTRY = 0x02014b50;
/** The end record, plus the longest comment that can follow it. */
const TAIL = 22 + 0xffff;

/** A file that isn't a zip we can read. */
export class ZipError extends Error {}

const viewOf = async (blob: Blob, start: number, end: number) => new DataView(await blob.slice(start, end).arrayBuffer());
const big = (view: DataView, at: number) => Number(view.getBigUint64(at, true));

/** Every file in the zip by its path, each read only when its function is called. */
export async function openZip(zip: Blob): Promise<Map<string, () => Promise<Blob>>> {
  const tailStart = Math.max(0, zip.size - TAIL);
  const tail = await viewOf(zip, tailStart, zip.size);
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== END) end--;
  if (end < 0) throw new ZipError("Not a zip file");

  let size = tail.getUint32(end + 12, true);
  let start = tail.getUint32(end + 16, true);
  if (end >= 20 && tail.getUint32(end - 20, true) === END64_LOCATOR) {
    const at = big(tail, end - 20 + 8);
    const record = await viewOf(zip, at, at + 56);
    if (record.byteLength < 56 || record.getUint32(0, true) !== END64) throw new ZipError("Damaged zip file");
    size = big(record, 40);
    start = big(record, 48);
  }

  const list = await viewOf(zip, start, start + size);
  const files = new Map<string, () => Promise<Blob>>();
  const decoder = new TextDecoder();
  for (let at = 0; at + 46 <= list.byteLength; ) {
    if (list.getUint32(at, true) !== ENTRY) throw new ZipError("Damaged zip file");
    const method = list.getUint16(at + 10, true);
    const nameLength = list.getUint16(at + 28, true);
    const extraLength = list.getUint16(at + 30, true);
    const name = decoder.decode(new Uint8Array(list.buffer, at + 46, nameLength));

    let packed = list.getUint32(at + 20, true);
    let offset = list.getUint32(at + 42, true);
    // Sizes past 4 GB are in a zip64 extra field, which holds only the ones that didn't fit.
    const extraEnd = at + 46 + nameLength + extraLength;
    for (let extra = at + 46 + nameLength; extra + 4 <= extraEnd; extra += 4 + list.getUint16(extra + 2, true)) {
      if (list.getUint16(extra, true) !== 1) continue;
      let value = extra + 4;
      if (list.getUint32(at + 24, true) === 0xffffffff) value += 8;
      if (packed === 0xffffffff) {
        packed = big(list, value);
        value += 8;
      }
      if (offset === 0xffffffff) offset = big(list, value);
    }

    if (!name.endsWith("/")) files.set(name, () => readEntry(zip, offset, packed, method));
    at = extraEnd + list.getUint16(at + 32, true);
  }
  return files;
}

async function readEntry(zip: Blob, offset: number, packed: number, method: number): Promise<Blob> {
  if (method !== 0 && method !== 8) throw new ZipError("Unknown compression");
  // The name and extra field are repeated before the data, and can differ in length.
  const header = await viewOf(zip, offset, offset + 30);
  const start = offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  const data = zip.slice(start, start + packed);
  if (method === 0) return data;
  return new Response(data.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
}
