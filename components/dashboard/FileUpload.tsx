"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Photo } from "@/lib/directory";
import FormField from "@/components/FormField";
import { ChoosePhotoButton } from "@/components/photos/PhotoDropzone";
import { compressImageIfNeeded, describePhoto, MAX_UPLOAD_BYTES } from "@/lib/compressImage";
import type { DraftPhoto } from "@/lib/listing/photoPreview";
import {
  allSpots,
  countLabel,
  GALLERY_SPOT,
  isSingleSpot,
  sameSpot,
  spotFromKey,
  spotKey,
  spotLabel,
  spotOfPhotoType,
  type PhotoSpot,
} from "@/lib/photos/model";
import { usePhotoDrop } from "@/lib/photos/usePhotoDrop";

// Must match the backend's multer fileFilter allowlist (api/middleware/upload.js)
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

interface Picked extends DraftPhoto {
  /** As chosen, to tell which ones weren't saved. */
  file: File;
}

/** Reads a chosen file: shrunk if it's too big to upload, with its size for the preview. */
async function readPicked(original: File): Promise<Picked> {
  const file = original.size > MAX_UPLOAD_BYTES ? await compressImageIfNeeded(original) : original;
  const details = await describePhoto(file);
  return { file, url: URL.createObjectURL(file), width: details?.width ?? null, height: details?.height ?? null };
}

/**
 * The admin's photo upload box (a business's Photos tab): choose or drop photos, choose
 * their location on the listing, and see them there before adding them. Photos that were
 * saved leave the box, so a second click can't upload them twice.
 */
export default function FileUpload({
  onUpload,
  uploading,
  existingPhotos,
  renderPreview,
}: {
  /** Uploads the photos, and resolves with the ones that weren't saved. */
  onUpload: (files: File[], spot: PhotoSpot) => Promise<File[]>;
  uploading: boolean;
  /**
   * The business's approved photos, to say what happens when the chosen location already has
   * one. Only `photo_type` and `timeline_slot` are read.
   */
  existingPhotos?: Pick<Photo, "photo_type" | "timeline_slot">[];
  /** Draws the listing with the chosen photos in place. */
  renderPreview?: (spot: PhotoSpot, drafts: DraftPhoto[]) => ReactNode;
}) {
  const [picked, setPicked] = useState<Picked[]>([]);
  const [spot, setSpot] = useState<PhotoSpot>(GALLERY_SPOT);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  // Every object URL made here, freed when the photo goes or the page closes.
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const made = urls.current;
    return () => made.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const single = isSingleSpot(spot);
  const chosen = single ? picked.slice(0, 1) : picked;
  const name = spotLabel(spot).toLowerCase();
  const occupied = single && (existingPhotos ?? []).some((photo) => sameSpot(spotOfPhotoType(photo.photo_type, photo.timeline_slot), spot));
  const busy = uploading || reading;

  function keepOnly(next: Picked[]) {
    for (const { url } of picked) {
      if (next.some((p) => p.url === url)) continue;
      URL.revokeObjectURL(url);
      urls.current.delete(url);
    }
    setPicked(next);
  }

  async function addFiles(files: File[]) {
    const photos = files.filter((file) => ALLOWED_TYPES.includes(file.type));
    setError(photos.length < files.length ? "Only JPEG, PNG, WebP or GIF photos work here." : null);
    if (photos.length === 0) return;
    setReading(true);
    const read: Picked[] = [];
    for (const file of photos) {
      try {
        const next = await readPicked(file);
        urls.current.add(next.url);
        read.push(next);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Couldn't read this photo.");
      }
    }
    // A location that holds one photo: the newest choice replaces the last one.
    if (read.length > 0) keepOnly(single ? read : [...picked, ...read]);
    setReading(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (chosen.length === 0) return;
    const failed = await onUpload(chosen.map((p) => p.file), spot);
    keepOnly(picked.filter((p) => failed.includes(p.file) || !chosen.includes(p)));
  }

  const { dragging, dropProps } = usePhotoDrop({ onFiles: (files) => void addFiles(files), disabled: busy });

  return (
    <form onSubmit={handleSubmit} className="rounded-[16px] border border-[#dbe0d9] bg-white p-6">
      <div className={renderPreview ? "grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]" : ""}>
        <div className="flex flex-col gap-4">
          <h4 className="font-display text-[16px] font-bold text-[#423926]">Upload photos</h4>
          <div
            {...dropProps}
            className={`flex flex-col items-center gap-3 rounded-[12px] border-2 border-dashed px-4 py-6 text-center transition-colors ${dragging ? "border-[#2c4a34] bg-[#f0f5ee]" : "border-[#dbe0d9]"}`}
          >
            <ChoosePhotoButton onFiles={(files) => void addFiles(files)} multiple={!single} disabled={busy} accept={ALLOWED_TYPES.join(",")}>
              {single ? `Choose ${spot.placement === "logo" ? "a logo" : "a photo"}` : "Choose photos"}
            </ChoosePhotoButton>
            <p className="font-body text-[12px] text-[#596155]">{reading ? "Getting it ready…" : single ? "or drag it here" : "or drag them here"}</p>
          </div>
          {error && (
            <p role="alert" className="font-body text-[12px] text-red-700">
              {error}
            </p>
          )}

          {chosen.length > 0 && (
            <ul aria-label="Chosen photos" className="flex flex-wrap gap-2">
              {chosen.map((photo) => (
                <li key={photo.url} className="relative h-16 w-16 overflow-hidden rounded-[8px] bg-[#efe9dc]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a file from this computer */}
                  <img src={photo.url} alt={photo.file.name} className={`h-full w-full ${spot.placement === "logo" ? "object-contain" : "object-cover"}`} />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => keepOnly(picked.filter((p) => p !== photo))}
                    aria-label={`Remove ${photo.file.name}`}
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#253022]/80 text-[12px] leading-none text-white hover:bg-[#253022] cursor-pointer"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          <FormField label="Location" id="photo_spot" as="select" value={spotKey(spot)} onChange={(e) => setSpot(spotFromKey(e.target.value) ?? spot)}>
            {allSpots().map((option) => (
              <option key={spotKey(option)} value={spotKey(option)}>
                {spotLabel(option)}
              </option>
            ))}
          </FormField>

          {single && picked.length > 1 && (
            <p className="font-body text-[12px] text-amber-800">Only one photo fits here, so just the first will be added.</p>
          )}
          {occupied && (
            <p className="font-body text-[12px] text-amber-800">
              {spot.placement === "logo" ? "This replaces the logo they have now." : `This replaces the ${name} they have now, which moves to the gallery.`}
            </p>
          )}
          <button
            type="submit"
            disabled={chosen.length === 0 || busy}
            className="self-start rounded-[8px] bg-[#2c4a34] px-6 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
          >
            {uploading ? "Adding…" : chosen.length > 1 ? `Add ${countLabel(chosen.length, "photo", "photos")} to listing` : "Add to listing"}
          </button>
        </div>
        {renderPreview?.(spot, chosen)}
      </div>
    </form>
  );
}
