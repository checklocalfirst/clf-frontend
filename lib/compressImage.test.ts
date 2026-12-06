// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  IMAGE_MESSAGES,
  ImageCheckError,
  compressImageIfNeeded,
  isHeic,
  preparePhotoForUpload,
  scaleToFit,
} from "./compressImage";

/*
 * jsdom has no image decoder and no canvas, so the browser pieces are stubbed:
 * createImageBitmap reports a size, and the canvas records what it was asked to draw.
 */

const drawn: { width: number; height: number }[] = [];
const close = vi.fn();

function stubDecoder(size: { width: number; height: number } | "fails") {
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => {
      if (size === "fails") throw new DOMException("The source image could not be decoded.", "InvalidStateError");
      return { ...size, close };
    })
  );
}

function photo(name: string, type: string, bytes = 1000): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

beforeEach(() => {
  drawn.length = 0;
  const ctx = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, callback) {
    drawn.push({ width: this.width, height: this.height });
    callback(new Blob([new Uint8Array(500)], { type: "image/jpeg" }));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("preparePhotoForUpload: iPhone (HEIC) photos", () => {
  it("converts a HEIC photo to JPEG when the browser can decode it", async () => {
    stubDecoder({ width: 2000, height: 1500 });
    const result = await preparePhotoForUpload(photo("IMG_0042.HEIC", "image/heic"));

    expect(result.converted).toBe(true);
    expect(result.file.type).toBe("image/jpeg");
    expect(result.file.name).toBe("IMG_0042.jpg");
    expect(drawn).toEqual([{ width: 2000, height: 1500 }]);
    expect(close).toHaveBeenCalled(); // decoded pixels are freed
  });

  it("asks for a JPEG when the browser can't decode HEIC", async () => {
    stubDecoder("fails");
    await expect(preparePhotoForUpload(photo("IMG_0042.heic", "image/heic"))).rejects.toThrow(IMAGE_MESSAGES.heic);
  });

  it("asks for a JPEG when the browser has no createImageBitmap at all", async () => {
    // A HEIC file with a blank type (some browsers do that) is still recognised by its name.
    const error = await preparePhotoForUpload(photo("IMG_0042.heif", "")).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ImageCheckError);
    expect((error as Error).message).toBe(IMAGE_MESSAGES.heic);
  });

  it("recognises HEIC by type or by extension", () => {
    expect(isHeic(photo("a.jpg", "image/heic"))).toBe(true);
    expect(isHeic(photo("a.HEIC", ""))).toBe(true);
    expect(isHeic(photo("a.jpg", "image/jpeg"))).toBe(false);
  });
});

describe("preparePhotoForUpload: size rules", () => {
  it("blocks a photo under 600 px on its long side", async () => {
    stubDecoder({ width: 590, height: 400 });
    await expect(preparePhotoForUpload(photo("tiny.jpg", "image/jpeg"))).rejects.toThrow(
      IMAGE_MESSAGES.tooSmall(590, 400)
    );
  });

  it("warns under 1200 px but uploads the original untouched", async () => {
    const original = photo("small.jpg", "image/jpeg");
    stubDecoder({ width: 800, height: 1100 }); // portrait: the long side is the height
    const result = await preparePhotoForUpload(original);

    expect(result.warning).toBe(IMAGE_MESSAGES.small(800, 1100));
    expect(result.file).toBe(original);
    expect(drawn).toEqual([]);
  });

  it("has no warning from 1200 px up", async () => {
    stubDecoder({ width: 1200, height: 900 });
    const result = await preparePhotoForUpload(photo("ok.webp", "image/webp"));
    expect(result.warning).toBeNull();
    expect(result.resized).toBe(false);
  });

  it("scales anything over 2400 px down to 2400 on the long side, as JPEG", async () => {
    stubDecoder({ width: 6000, height: 4000 });
    const result = await preparePhotoForUpload(photo("huge.png", "image/png"));

    expect(result).toMatchObject({ width: 2400, height: 1600, resized: true, converted: false, warning: null });
    expect(result.file.type).toBe("image/jpeg");
    expect(drawn).toEqual([{ width: 2400, height: 1600 }]);
  });

  it("refuses files that aren't JPEG, PNG or WebP", async () => {
    stubDecoder({ width: 2000, height: 2000 });
    await expect(preparePhotoForUpload(photo("menu.pdf", "application/pdf"))).rejects.toThrow(IMAGE_MESSAGES.wrongType);
  });

  it("says so when a photo can't be opened", async () => {
    stubDecoder("fails");
    await expect(preparePhotoForUpload(photo("broken.jpg", "image/jpeg"))).rejects.toThrow(IMAGE_MESSAGES.unreadable);
  });
});

describe("shared helpers", () => {
  it("scaleToFit never scales up", () => {
    expect(scaleToFit(1000, 500, 2400)).toEqual({ width: 1000, height: 500 });
    expect(scaleToFit(3000, 4000, 2400)).toEqual({ width: 1800, height: 2400 });
  });

  it("compressImageIfNeeded still leaves files under the limit alone (admin uploads)", async () => {
    const small = photo("fine.jpg", "image/jpeg", 10);
    await expect(compressImageIfNeeded(small)).resolves.toBe(small);
  });
});
