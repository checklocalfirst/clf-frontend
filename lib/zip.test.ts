import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { openZip, ZipError } from "./zip";

type Entry = { name: string; text: string; deflate?: boolean; zip64?: boolean };

/** A small zip, written by hand so its zip64 records can be tested without a 4 GB file. */
function makeZip(entries: Entry[], { zip64End = false, comment = "" } = {}): Blob {
  const parts: Buffer[] = [];
  const list: Buffer[] = [];
  let offset = 0;
  for (const { name, text, deflate, zip64 } of entries) {
    const data = deflate ? deflateRawSync(text) : Buffer.from(text);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(Buffer.byteLength(name), 26);
    local.writeUInt16LE(4, 28); // an extra field the list below doesn't have
    const extra = Buffer.alloc(zip64 ? 28 : 0);
    if (zip64) {
      extra.writeUInt16LE(1, 0);
      extra.writeUInt16LE(24, 2);
      extra.writeBigUInt64LE(BigInt(Buffer.byteLength(text)), 4);
      extra.writeBigUInt64LE(BigInt(data.length), 12);
      extra.writeBigUInt64LE(BigInt(offset), 20);
    }
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(deflate ? 8 : 0, 10);
    entry.writeUInt32LE(zip64 ? 0xffffffff : data.length, 20);
    entry.writeUInt32LE(zip64 ? 0xffffffff : Buffer.byteLength(text), 24);
    entry.writeUInt16LE(Buffer.byteLength(name), 28);
    entry.writeUInt16LE(extra.length, 30);
    entry.writeUInt32LE(zip64 ? 0xffffffff : offset, 42);
    list.push(entry, Buffer.from(name), extra);
    parts.push(local, Buffer.from(name), Buffer.alloc(4), data);
    offset += 34 + Buffer.byteLength(name) + data.length;
  }
  const listed = Buffer.concat(list);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt32LE(zip64End ? 0xffffffff : listed.length, 12);
  end.writeUInt32LE(zip64End ? 0xffffffff : offset, 16);
  end.writeUInt16LE(comment.length, 20);
  const end64 = Buffer.alloc(zip64End ? 76 : 0);
  if (zip64End) {
    end64.writeUInt32LE(0x06064b50, 0);
    end64.writeBigUInt64LE(BigInt(listed.length), 40);
    end64.writeBigUInt64LE(BigInt(offset), 48);
    end64.writeUInt32LE(0x07064b50, 56);
    end64.writeBigUInt64LE(BigInt(offset + listed.length), 64);
  }
  return new Blob([Buffer.concat([...parts, listed, end64, end, Buffer.from(comment)])]);
}

const contents = async (zip: Blob) => Object.fromEntries(await Promise.all([...(await openZip(zip))].map(async ([name, read]) => [name, await (await read()).text()])));

describe("openZip", () => {
  it("reads stored and compressed files, and skips folders", async () => {
    const zip = makeZip([{ name: "media/", text: "" }, { name: "media/a.txt", text: "Café" }, { name: "b.txt", text: "Reno ".repeat(500), deflate: true }], { comment: "made by hand" });
    expect(await contents(zip)).toEqual({ "media/a.txt": "Café", "b.txt": "Reno ".repeat(500) });
  });

  it("reads the records very big zips use", async () => {
    const zip = makeZip([{ name: "a.txt", text: "one", zip64: true }, { name: "b.txt", text: "two two two", deflate: true, zip64: true }], { zip64End: true });
    expect(await contents(zip)).toEqual({ "a.txt": "one", "b.txt": "two two two" });
  });

  it("says when it isn't a zip", async () => {
    await expect(openZip(new Blob(["just some text that is not a zip file"]))).rejects.toThrow(ZipError);
    await expect(openZip(new Blob([]))).rejects.toThrow(ZipError);
  });
});
