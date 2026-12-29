/**
 * Getting a photo ready in the browser before it is uploaded: decoding, size checks,
 * converting iPhone (HEIC) photos, scaling down and JPEG compression.
 *
 * - Admin uploads use `compressImageIfNeeded` (shrink only when over the size limit).
 * - Owner uploads use `preparePhotoForUpload`, which adds the listing-photo rules
 *   (PLAN §10.3): refuse tiny photos, warn about small ones, scale down huge ones.
 *
 * Doing this in the browser saves the owner's mobile data and keeps HEIC (which other
 * browsers can't display) out of our storage.
 *
 * Both also measure what the API stores with each photo (migration 051, see
 * `PhotoDetails`): its size, a 480 px thumbnail (the upload's preview; stored only for
 * admin uploads, see lib/photos/photoForm.ts), and a tiny
 * blurred preview shown while the photo loads. Working these out here means the API
 * needs no image library.
 */

// Must match the API's limit for the public photo bucket, which approved photos move to.
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Longest side, in pixels, that we upload. Bigger photos are scaled down first. */
export const MAX_IMAGE_DIMENSION = 2400;

/** Long side of the preview thumbnail uploaded next to each photo. */
export const THUMBNAIL_LONG_SIDE = 480;
const THUMBNAIL_QUALITY = 0.8;

/** Long side of the blur preview: a handful of pixels is all a blur needs. */
const BLUR_LONG_SIDE = 12;
/** The API refuses longer blur previews (migration 051); real ones are well under 1,000. */
const BLUR_MAX_LENGTH = 3000;

/** Size rules for listing photos, measured on the photo's long side. */
export const PHOTO_SIZE_RULES = {
  /** Smaller than this is refused: it would look blurry even as a thumbnail. */
  minLongSide: 600,
  /** Smaller than this gets a warning: fine on a phone, soft on a big screen. */
  recommendedLongSide: 1200,
  /** Bigger than this is scaled down before upload. */
  maxLongSide: MAX_IMAGE_DIMENSION,
} as const;

/**
 * A logo shows about 110 px wide, so much smaller files than photos are fine (many owners
 * only have a small one), and there's no "quite small" warning above the minimum.
 */
export const LOGO_SIZE_RULES = { minLongSide: 200, recommendedLongSide: 200, maxLongSide: MAX_IMAGE_DIMENSION } as const;

/**
 * The file input's accept list for listing photos. Leaving HEIC out on purpose makes
 * iPhones hand the page a JPEG copy when a photo is picked from the library.
 */
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

export const IMAGE_MESSAGES = {
  heic: "This is an iPhone (HEIC) photo. Upload it from your phone, or save it as JPEG first.",
  wrongType: "This isn't a photo we can use. Choose a JPEG, PNG or WebP photo.",
  unreadable: "We couldn't open this photo. Save it as a JPEG and try again.",
  noCanvas: "This browser can't prepare photos for upload. Try another browser, or upload from your phone.",
  stillTooLarge: "This image is still too large after compression. Please choose a smaller file.",
  tooSmall: (w: number, h: number, min: number = PHOTO_SIZE_RULES.minLongSide) =>
    `This photo is too small (${w} × ${h} px). Choose one at least ${min} px on its longest side.`,
  small: (w: number, h: number) =>
    `This photo is quite small (${w} × ${h} px), so it may look blurry on big screens. Photos ${PHOTO_SIZE_RULES.recommendedLongSide} px or larger look best.`,
} as const;

/** A problem with the photo itself. The message is written for the person who chose it. */
export class ImageCheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageCheckError";
  }
}

const ACCEPTED_TYPES = new Set(PHOTO_ACCEPT.split(","));
const HEIC_TYPES = new Set(["image/heic", "image/heif", "image/heic-sequence", "image/heif-sequence"]);

/** iPhone photos. Some browsers leave `type` empty for them, so the extension counts too. */
export function isHeic(file: File): boolean {
  return HEIC_TYPES.has(file.type.toLowerCase()) || /\.hei[cf]$/i.test(file.name);
}

function isAcceptedPhotoType(file: File): boolean {
  if (ACCEPTED_TYPES.has(file.type)) return true;
  // A few drag sources leave the type blank; the API checks the real bytes anyway.
  return file.type === "" && /\.(jpe?g|png|webp)$/i.test(file.name);
}

/* ── Decoding and encoding ────────────────────────────────────────────── */

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  /** Frees the decoded pixels. Always call it when done. */
  release: () => void;
}

function loadImageElement(file: File): Promise<DecodedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => {} });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Couldn't read this image file."));
    };
    img.src = url;
  });
}

/**
 * createImageBitmap is preferred: it applies the photo's EXIF rotation, and it is the
 * only decoder that can read HEIC (Safari). <img> is the fallback for older browsers.
 */
async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap !== "function") return loadImageElement(file);
  const bitmap = await createImageBitmap(file);
  return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
}

/** Width and height scaled down (never up) so the long side is at most `maxLongSide`. */
export function scaleToFit(width: number, height: number, maxLongSide: number) {
  const longSide = Math.max(width, height);
  if (longSide <= maxLongSide) return { width, height };
  const scale = maxLongSide / longSide;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

function drawToCanvas(image: DecodedImage, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageCheckError(IMAGE_MESSAGES.noCanvas);
  // JPEG has no transparency: paint white first so see-through PNG areas don't turn black.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  // Big reductions (2400 px to a 480 px thumbnail) look jagged without this.
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image.source, 0, 0, width, height);
  return canvas;
}

/** Re-encodes as JPEG at shrinking quality, then shrinking size, until it fits in maxBytes. */
async function encodeJpeg(image: DecodedImage, width: number, height: number, maxBytes: number) {
  let quality = 0.9;
  for (let attempt = 0; attempt < 8; attempt++) {
    const blob = await canvasToBlob(drawToCanvas(image, width, height), quality);
    if (blob && blob.size <= maxBytes) return { blob, width, height };
    if (quality > 0.5) {
      quality -= 0.15;
    } else {
      width = Math.round(width * 0.85);
      height = Math.round(height * 0.85);
    }
  }
  throw new ImageCheckError(IMAGE_MESSAGES.stillTooLarge);
}

function asJpegFile(blob: Blob, originalName: string): File {
  const name = originalName.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
}

/* ── Thumbnail and blur preview ───────────────────────────────────────── */

/**
 * What the API stores with a photo besides the file (migration 051). The extras are
 * niceties: when this browser can't make one it is null, and the photo uploads anyway.
 */
export interface PhotoDetails {
  /** Size in pixels of the file being uploaded. */
  width: number;
  height: number;
  /** A small JPEG copy (THUMBNAIL_LONG_SIDE) that owner and admin screens show instead of the photo. */
  thumbnail: File | null;
  /** A tiny JPEG as a data: URL, shown blurred while the photo loads on the listing. */
  blurDataUrl: string | null;
}

async function makeThumbnail(image: DecodedImage, originalName: string): Promise<File | null> {
  try {
    const size = scaleToFit(image.width, image.height, THUMBNAIL_LONG_SIDE);
    const blob = await canvasToBlob(drawToCanvas(image, size.width, size.height), THUMBNAIL_QUALITY);
    if (!blob) return null;
    const name = originalName.replace(/\.[^.]+$/, "") + "_thumb.jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return null;
  }
}

function makeBlurDataUrl(image: DecodedImage): string | null {
  try {
    const size = scaleToFit(image.width, image.height, BLUR_LONG_SIDE);
    const url = drawToCanvas(image, Math.max(1, size.width), Math.max(1, size.height)).toDataURL("image/jpeg", 0.7);
    return typeof url === "string" && url.startsWith("data:image/jpeg;base64,") && url.length <= BLUR_MAX_LENGTH ? url : null;
  } catch {
    return null;
  }
}

/** The thumbnail and blur preview of a decoded photo whose upload is `width` × `height`. */
async function detailsOf(image: DecodedImage, originalName: string, width: number, height: number): Promise<PhotoDetails> {
  return { width, height, thumbnail: await makeThumbnail(image, originalName), blurDataUrl: makeBlurDataUrl(image) };
}

/**
 * The details of a photo that is ready to upload (admin uploads, after
 * compressImageIfNeeded). Null when the browser can't read it: the photo is then
 * uploaded without them, as before.
 */
export async function describePhoto(file: File): Promise<PhotoDetails | null> {
  let image: DecodedImage;
  try {
    image = await decodeImage(file);
  } catch {
    return null;
  }
  try {
    return await detailsOf(image, file.name, image.width, image.height);
  } finally {
    image.release();
  }
}

/* ── Public helpers ───────────────────────────────────────────────────── */

/**
 * Re-encodes a file as JPEG at shrinking quality/dimensions until it fits under
 * maxBytes. Animated GIFs are rejected instead of silently collapsed to one frame.
 */
export async function compressImageIfNeeded(file: File, maxBytes = MAX_UPLOAD_BYTES): Promise<File> {
  if (file.size <= maxBytes) return file;

  if (file.type === "image/gif") {
    throw new Error(
      `This GIF is ${(file.size / 1024 / 1024).toFixed(1)}MB — animated GIFs can't be auto-compressed without losing their animation. Please choose a file under 5MB.`
    );
  }

  const image = await decodeImage(file).catch(() => {
    throw new Error("Couldn't read this image file.");
  });
  try {
    const { width, height } = scaleToFit(image.width, image.height, MAX_IMAGE_DIMENSION);
    const { blob } = await encodeJpeg(image, width, height, maxBytes);
    return asJpegFile(blob, file.name);
  } finally {
    image.release();
  }
}

export interface PreparedPhoto {
  /** What to upload: the original, or a JPEG copy when it was converted, resized or shrunk. */
  file: File;
  /** Size of what will be uploaded. */
  width: number;
  height: number;
  /** Set when the photo can be used but is small. */
  warning: string | null;
  /** Converted from iPhone HEIC to JPEG. */
  converted: boolean;
  /** Scaled down to fit PHOTO_SIZE_RULES.maxLongSide. */
  resized: boolean;
  /** Size, thumbnail and blur preview to send with the file (see PhotoDetails). */
  details: PhotoDetails;
}

/**
 * Checks and prepares one listing photo. Throws ImageCheckError, with a message for the
 * person, when the photo can't be used (wrong type, HEIC this browser can't read, too small).
 */
export async function preparePhotoForUpload(
  file: File,
  maxBytes = MAX_UPLOAD_BYTES,
  rules: typeof PHOTO_SIZE_RULES | typeof LOGO_SIZE_RULES = PHOTO_SIZE_RULES
): Promise<PreparedPhoto> {
  const heic = isHeic(file);
  if (!heic && !isAcceptedPhotoType(file)) throw new ImageCheckError(IMAGE_MESSAGES.wrongType);
  // Only createImageBitmap can read HEIC, and only in Safari; elsewhere ask for a JPEG.
  if (heic && typeof createImageBitmap !== "function") throw new ImageCheckError(IMAGE_MESSAGES.heic);

  let image: DecodedImage;
  try {
    image = await decodeImage(file);
  } catch {
    throw new ImageCheckError(heic ? IMAGE_MESSAGES.heic : IMAGE_MESSAGES.unreadable);
  }

  try {
    const { width, height } = image;
    const longSide = Math.max(width, height);
    if (longSide < rules.minLongSide) throw new ImageCheckError(IMAGE_MESSAGES.tooSmall(width, height, rules.minLongSide));
    const warning = longSide < rules.recommendedLongSide ? IMAGE_MESSAGES.small(width, height) : null;
    const resized = longSide > rules.maxLongSide;

    if (!heic && !resized && file.size <= maxBytes) {
      const details = await detailsOf(image, file.name, width, height);
      return { file, width, height, warning, converted: false, resized: false, details };
    }

    const target = scaleToFit(width, height, rules.maxLongSide);
    const encoded = await encodeJpeg(image, target.width, target.height, maxBytes);
    return {
      file: asJpegFile(encoded.blob, file.name),
      width: encoded.width,
      height: encoded.height,
      warning,
      converted: heic,
      resized,
      details: await detailsOf(image, file.name, encoded.width, encoded.height),
    };
  } finally {
    image.release();
  }
}
