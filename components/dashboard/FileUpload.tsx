"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { Photo, PhotoType } from "@/lib/directory";
import FormField from "@/components/FormField";
import { compressImageIfNeeded, MAX_UPLOAD_BYTES } from "@/lib/compressImage";
import {
  allSpots,
  GALLERY_SPOT,
  isSingleSpot,
  photoTypeOfSpot,
  sameSpot,
  spotFromKey,
  spotKey,
  spotLabel,
  spotOfPhotoType,
  type PhotoSpot,
} from "@/lib/photos/model";

// Must match the backend's multer fileFilter allowlist (api/middleware/upload.js)
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * The admin's photo upload form (a business's Photos tab): a file, the spot it goes in
 * (named as on the Reviews page), and an order for gallery photos. It empties itself once
 * the page says the photo was saved, so a second click can't upload it twice.
 */
export default function FileUpload({
  onUpload,
  uploading,
  existingPhotos,
}: {
  /** Resolves true once the photo is saved: the form then starts over. */
  onUpload: (file: File, photoType: PhotoType, displayOrder?: number, timelineSlot?: 1 | 2 | 3) => Promise<boolean> | boolean | void;
  uploading: boolean;
  /**
   * The business's approved photos, to say when the chosen spot already has one (it then
   * moves to the gallery). Only `photo_type` and `timeline_slot` are read.
   */
  existingPhotos?: Pick<Photo, "photo_type" | "timeline_slot">[];
}) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [spot, setSpot] = useState<PhotoSpot>(GALLERY_SPOT);
  const [displayOrder, setDisplayOrder] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [wasCompressed, setWasCompressed] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const occupied =
    isSingleSpot(spot) && (existingPhotos ?? []).some((photo) => sameSpot(spotOfPhotoType(photo.photo_type, photo.timeline_slot), spot));

  function showFile(next: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setPreviewUrl(next ? URL.createObjectURL(next) : null);
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setFileError(null);
    setWasCompressed(false);

    if (!f) {
      showFile(null);
      return;
    }

    if (!ALLOWED_TYPES.includes(f.type)) {
      showFile(null);
      setFileError("Unsupported file type. Please choose a JPEG, PNG, WebP, or GIF image.");
      e.target.value = "";
      return;
    }

    if (f.size <= MAX_UPLOAD_BYTES) {
      showFile(f);
      return;
    }

    setCompressing(true);
    try {
      showFile(await compressImageIfNeeded(f));
      setWasCompressed(true);
    } catch (err) {
      showFile(null);
      setFileError(err instanceof Error ? err.message : "Couldn't compress this image.");
      e.target.value = "";
    } finally {
      setCompressing(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    const { photo_type, timeline_slot } = photoTypeOfSpot(spot);
    const saved = await onUpload(file, photo_type, displayOrder ? Number(displayOrder) : undefined, timeline_slot ?? undefined);
    if (saved !== true) return;
    showFile(null);
    setWasCompressed(false);
    setDisplayOrder("");
    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 bg-white border border-[#dbe0d9] rounded-[16px] p-6">
      <div className="flex flex-col gap-2">
        <label htmlFor="photo_file" className="font-body font-semibold text-[13px] text-[#423926]">
          Photo
        </label>
        <input
          ref={fileInput}
          id="photo_file"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFileChange}
          className="font-body text-[13px] file:mr-3 file:cursor-pointer file:rounded-[6px] file:border file:border-[#dbe0d9] file:bg-white file:px-3 file:py-[6px] file:font-display file:font-bold file:text-[12px] file:text-[#423926] file:uppercase hover:file:border-[#b7a78c] file:transition-colors"
        />
        <p className="font-body text-[12px] text-[#b7a78c]">JPEG, PNG, WebP, or GIF only.</p>
        {compressing && (
          <p className="font-body text-[12px] text-[#596155]">Compressing image to fit the 5MB limit…</p>
        )}
        {wasCompressed && !compressing && (
          <p className="font-body text-[12px] text-[#2c4a34]">
            Image was over 5MB, so it was automatically compressed.
          </p>
        )}
        {fileError && <p className="font-body text-[12px] text-red-600">{fileError}</p>}
      </div>
      {previewUrl && (
        <div className="w-32 h-32 rounded-[8px] overflow-hidden bg-[#b7a78c]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
        </div>
      )}
      <div className="flex gap-3">
        <FormField
          label="Spot"
          id="photo_spot"
          as="select"
          value={spotKey(spot)}
          onChange={(e) => setSpot(spotFromKey(e.target.value) ?? spot)}
          className="flex-1"
        >
          {allSpots().map((option) => (
            <option key={spotKey(option)} value={spotKey(option)}>
              {spotLabel(option)}
            </option>
          ))}
        </FormField>
        {spot.placement === "gallery" && (
          <FormField
            label="Display Order (optional)"
            id="display_order"
            type="number"
            value={displayOrder}
            onChange={(e) => setDisplayOrder(e.target.value)}
            className="flex-1"
          />
        )}
      </div>
      {occupied && (
        <p className="font-body text-[12px] text-amber-800">
          This business already has a {spotLabel(spot).toLowerCase()}. Uploading moves that one to the gallery.
        </p>
      )}
      <button
        type="submit"
        disabled={!file || uploading || compressing}
        className="self-start bg-[#2c4a34] rounded-[8px] px-6 py-[10px] font-display font-bold text-[13px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {compressing ? "Compressing..." : uploading ? "Uploading..." : "Upload Photo"}
      </button>
    </form>
  );
}
