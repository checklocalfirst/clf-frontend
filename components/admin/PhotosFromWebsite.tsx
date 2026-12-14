"use client";

import { useState, type FormEvent } from "react";
import FormField from "@/components/FormField";
import { ApiError, ERROR_MESSAGES } from "@/lib/api";
import { uploadPhoto } from "@/lib/admin/photos";
import {
  chooseRole,
  fetchPhotoFile,
  pageNames,
  planImport,
  scanForPhotos,
  type FoundPhoto,
  type ImportRole,
  type PhotoScan,
} from "@/lib/admin/photoImport";
import { compressImageIfNeeded, describePhoto, PHOTO_SIZE_RULES } from "@/lib/compressImage";
import type { Photo } from "@/lib/directory";

/** Smaller than this on both sides is an icon or a button, not a photo: not offered. */
const ICON_SIZE = 100;

const ROLE_LABELS: Record<ImportRole, string> = {
  main: "Main photo",
  owner: "Owner photo",
  gallery: "Gallery",
};

type Loaded = { width: number; height: number } | "broken";

/** Longer than twice its width (or the other way round): a banner, a strip or a phone splash screen. */
const ODD_SHAPE = 2;

/** A banner, strip or small image: shown only on request, since it rarely makes a listing photo. */
export function isOddImage(size: Loaded | undefined): boolean {
  if (!size || size === "broken") return false;
  const long = Math.max(size.width, size.height);
  const short = Math.max(1, Math.min(size.width, size.height));
  return long / short > ODD_SHAPE || long < PHOTO_SIZE_RULES.minLongSide;
}

type Outcome = { url: string; ok: true } | { url: string; ok: false; error: string };

function messageOf(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return ERROR_MESSAGES.generic;
}

/**
 * "Add photos from a website" on an admin's business Photos tab: paste the business's
 * website (or one photo's link), tick the photos to keep, pick the main and owner photos,
 * and they're added like hand uploads: approved, with thumbnails and blur previews.
 */
export default function PhotosFromWebsite({
  token,
  businessId,
  existingPhotos,
  onAdded,
  onDone,
}: {
  token: string | undefined;
  businessId: number;
  /** The business's approved photos: to warn before replacing a main or owner photo, and to order the gallery. */
  existingPhotos: Pick<Photo, "photo_type">[];
  /** Called after each photo is saved, with the saved row. */
  onAdded: (photo: Photo) => void;
  /** Called once a batch is finished, with how many were saved and how many failed. */
  onDone: (result: { added: number; failed: number }) => void;
}) {
  const [url, setUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scan, setScan] = useState<PhotoScan | null>(null);
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({});
  const [chosen, setChosen] = useState<Map<string, ImportRole>>(new Map());
  const [adding, setAdding] = useState<{ done: number; total: number } | null>(null);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [showOthers, setShowOthers] = useState(false);

  const hasMain = existingPhotos.some((photo) => photo.photo_type === "listing");
  const hasOwner = existingPhotos.some((photo) => photo.photo_type === "owner");
  const galleryCount = existingPhotos.filter((photo) => photo.photo_type === "gallery").length;

  const added = new Set(outcomes.filter((o) => o.ok).map((o) => o.url));
  const failed = outcomes.filter((o): o is Extract<Outcome, { ok: false }> => !o.ok);

  /** Found photos worth showing: not broken, not icon-sized, not already added. */
  const shown: FoundPhoto[] = (scan?.images ?? []).filter((photo) => {
    const size = loaded[photo.url];
    if (size === "broken") return false;
    if (size && size.width < ICON_SIZE && size.height < ICON_SIZE) return false;
    return !added.has(photo.url);
  });
  // Photos first; banners, logos and small images (once their size is known) behind a button.
  const likely = shown.filter((photo) => !isOddImage(loaded[photo.url]));
  const others = shown.filter((photo) => isOddImage(loaded[photo.url]));
  const chosenShown = new Map([...chosen].filter(([photoUrl]) => shown.some((photo) => photo.url === photoUrl)));
  const roles = new Set(chosenShown.values());

  function renderCard(photo: FoundPhoto) {
    const role = chosenShown.get(photo.url);
    const size = loaded[photo.url];
    const small = size && size !== "broken" && Math.max(size.width, size.height) < PHOTO_SIZE_RULES.minLongSide;
    const checkboxId = `from-website-${(scan?.images ?? []).indexOf(photo)}`;
    return (
      <li
        key={photo.url}
        className={`flex flex-col gap-2 border rounded-[12px] p-2 ${role ? "border-[#2c4a34] bg-[#f4f7f3]" : "border-[#dbe0d9]"}`}
      >
        <label htmlFor={checkboxId} className="cursor-pointer">
          <span className="block aspect-square rounded-[8px] overflow-hidden bg-[#efe9df]">
            {/* Another site's photo, shown straight from it: not one of ours, so not through Next's optimiser. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.url}
              alt={photo.alt ?? ""}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onLoad={(e) => markLoaded(photo.url, { width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
              onError={() => markLoaded(photo.url, "broken")}
            />
          </span>
        </label>
        <div className="flex items-center gap-2">
          <input
            id={checkboxId}
            type="checkbox"
            checked={role !== undefined}
            disabled={busy}
            onChange={(e) => setChosen((prev) => chooseRole(prev, photo.url, e.target.checked ? "gallery" : null))}
            className="h-4 w-4 accent-[#2c4a34] cursor-pointer"
          />
          <label htmlFor={checkboxId} className="font-body text-[12px] text-[#423926] cursor-pointer">
            Add this photo
          </label>
        </div>
        {size && size !== "broken" && (
          <p className={`font-body text-[11px] ${small ? "text-amber-800" : "text-[#596155]"}`}>
            {size.width} × {size.height} px{small ? ": small, may look blurry" : ""}
          </p>
        )}
        {role && (
          <FormField
            label="Use as"
            id={`${checkboxId}-role`}
            as="select"
            value={role}
            disabled={busy}
            onChange={(e) => setChosen((prev) => chooseRole(prev, photo.url, e.target.value as ImportRole))}
          >
            {(Object.keys(ROLE_LABELS) as ImportRole[]).map((option) => (
              <option key={option} value={option}>
                {ROLE_LABELS[option]}
              </option>
            ))}
          </FormField>
        )}
      </li>
    );
  }

  async function handleScan(e: FormEvent) {
    e.preventDefault();
    if (!token || !url.trim()) {
      setScanError("Paste the business's website address first.");
      return;
    }
    setScanning(true);
    setScanError(null);
    setScan(null);
    setLoaded({});
    setChosen(new Map());
    setOutcomes([]);
    setShowOthers(false);
    try {
      const result = await scanForPhotos(token, businessId, url.trim());
      setScan(result);
      // A link straight to one photo: tick it.
      if (result.images.length === 1 && result.images[0].source === "link") {
        setChosen(new Map([[result.images[0].url, hasMain ? "gallery" : "main"]]));
      }
    } catch (err) {
      setScanError(messageOf(err));
    } finally {
      setScanning(false);
    }
  }

  function markLoaded(photoUrl: string, size: Loaded) {
    setLoaded((prev) => (prev[photoUrl] ? prev : { ...prev, [photoUrl]: size }));
  }

  async function handleAdd() {
    if (!token || adding || !scan) return;
    const steps = planImport(shown, chosenShown, galleryCount);
    if (steps.length === 0) return;
    setAdding({ done: 0, total: steps.length });
    const results: Outcome[] = [];
    // One at a time: each photo is decoded in this tab, and the API fetches each from the site.
    for (const [index, step] of steps.entries()) {
      try {
        const file = await compressImageIfNeeded(await fetchPhotoFile(token, businessId, step.url));
        const details = await describePhoto(file);
        const photo = await uploadPhoto(token, businessId, file, step.photo_type, step.display_order, undefined, details);
        onAdded(photo);
        results.push({ url: step.url, ok: true });
      } catch (err) {
        results.push({ url: step.url, ok: false, error: messageOf(err) });
      }
      setAdding({ done: index + 1, total: steps.length });
    }
    // A photo tried again replaces its earlier failure.
    setOutcomes((prev) => [...prev.filter((o) => !results.some((r) => r.url === o.url)), ...results]);
    setChosen((prev) => new Map([...prev].filter(([photoUrl]) => !results.some((r) => r.ok && r.url === photoUrl))));
    setAdding(null);
    onDone({ added: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length });
  }

  const addedCount = added.size;
  const busy = scanning || adding !== null;

  return (
    <section aria-labelledby="from-website-heading" className="flex flex-col gap-4 bg-white border border-[#dbe0d9] rounded-[16px] p-6">
      <div className="flex flex-col gap-1">
        <h4 id="from-website-heading" className="font-display font-bold text-[16px] text-[#423926]">
          Add photos from a website
        </h4>
        <p className="font-body text-[13px] text-[#596155]">
          Paste the business&apos;s website, or a page of it like Gallery or About, or a link to one photo. You&apos;ll
          see the photos we find and can pick which to add. Instagram and Facebook can&apos;t be read this way.
        </p>
      </div>

      <form onSubmit={handleScan} className="flex flex-col sm:flex-row gap-3 sm:items-end">
        <FormField
          label="Website or photo link"
          id="from_website_url"
          type="text"
          inputMode="url"
          autoComplete="off"
          placeholder="https://www.example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          error={scanError ?? undefined}
          className="flex-1"
          disabled={busy}
        />
        <button
          type="submit"
          disabled={busy}
          className="self-start sm:self-auto h-[44px] bg-[#2c4a34] rounded-[8px] px-6 font-display font-bold text-[13px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {scanning ? "Looking…" : "Find photos"}
        </button>
      </form>

      {scan && (
        <div className="flex flex-col gap-4">
          <p className="font-body text-[13px] text-[#596155]" aria-live="polite">
            {shown.length === 0 && addedCount === 0
              ? "We didn't find any photos on that page. Try another page of the site, like Gallery or About, or save the photos from your browser and upload them below."
              : `${shown.length} ${shown.length === 1 ? "photo" : "photos"} found${scan.title ? ` on “${scan.title}”` : ""}. Tick the ones to add.`}
            {addedCount > 0 && ` ${addedCount} added.`}
          </p>
          {(scan.pages_read?.length ?? 0) > 0 && scan.images[0]?.source !== "link" && (
            <p className="font-body text-[12px] text-[#596155]">
              Looked at: {pageNames(scan.pages_read ?? []).join(", ")}. Not the photos you want? Open the page that has
              them in your browser, copy its address, and paste it above.
            </p>
          )}

          {shown.length > 0 && (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => setChosen(new Map(likely.map((photo) => [photo.url, chosenShown.get(photo.url) ?? "gallery"])))}
                className="font-display font-bold text-[11px] text-[#2c4a34] uppercase hover:text-[#253022] cursor-pointer disabled:opacity-60"
              >
                Tick all
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setChosen(new Map())}
                className="font-display font-bold text-[11px] text-[#2c4a34] uppercase hover:text-[#253022] cursor-pointer disabled:opacity-60"
              >
                Clear
              </button>
            </div>
          )}

          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-4">{likely.map(renderCard)}</ul>

          {others.length > 0 && (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setShowOthers((prev) => !prev)}
                aria-expanded={showOthers}
                className="self-start font-display font-bold text-[11px] text-[#2c4a34] uppercase hover:text-[#253022] cursor-pointer"
              >
                {showOthers ? "Hide" : "Show"} {others.length} more {others.length === 1 ? "image" : "images"} (banners, logos and small images)
              </button>
              {showOthers && <ul className="grid grid-cols-2 sm:grid-cols-3 gap-4">{others.map(renderCard)}</ul>}
            </div>
          )}

          {roles.has("main") && hasMain && (
            <p className="font-body text-[12px] text-amber-800">
              This business already has a main photo. The new one takes its place, and the old one moves to the gallery.
            </p>
          )}
          {roles.has("owner") && hasOwner && (
            <p className="font-body text-[12px] text-amber-800">
              This business already has an owner photo. The new one takes its place, and the old one moves to the gallery.
            </p>
          )}

          {failed.length > 0 && (
            <div role="alert" className="flex flex-col gap-1 border border-red-200 bg-red-50 rounded-[8px] p-3">
              <p className="font-body font-semibold text-[13px] text-red-700">
                {failed.length === 1 ? "1 photo wasn't added" : `${failed.length} photos weren't added`}. Save {failed.length === 1 ? "it" : "them"}{" "}
                from your browser and upload {failed.length === 1 ? "it" : "them"} below instead.
              </p>
              <ul className="list-disc pl-5">
                {failed.map((outcome) => (
                  <li key={outcome.url} className="font-body text-[12px] text-red-700 break-all">
                    {outcome.error} ({outcome.url})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {shown.length > 0 && (
            <button
              type="button"
              onClick={handleAdd}
              disabled={busy || chosenShown.size === 0}
              className="self-start bg-[#2c4a34] rounded-[8px] px-6 py-[10px] font-display font-bold text-[13px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {adding
                ? `Adding ${Math.min(adding.done + 1, adding.total)} of ${adding.total}…`
                : chosenShown.size === 0
                  ? "Tick photos to add"
                  : `Add ${chosenShown.size} ${chosenShown.size === 1 ? "photo" : "photos"}`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
