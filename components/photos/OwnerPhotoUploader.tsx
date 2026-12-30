"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { countLabel, GALLERY_SPOT, sameSpot, spotOf, uploadResultMessage, type SingleSpot } from "@/lib/photos/model";
import { MAX_PENDING_PHOTOS } from "@/lib/photos/ownerPhotos";
import { useUploadQueue } from "@/lib/photos/useUploadQueue";
import OwnerDraftPreview from "./OwnerDraftPreview";
import PhotoDropzone from "./PhotoDropzone";
import { usePhotoSpots } from "./PhotoSpotsProvider";
import UploadQueueItem from "./UploadQueueItem";

/** The send button: "Send 2 photos for review", or "Add photo" when the photos skip review. */
export function sendLabel(count: number, publishes: boolean): string {
  if (publishes) return count === 1 ? "Add photo" : `Add ${count} photos`;
  return `Send ${countLabel(count, "photo", "photos")} for review`;
}

/**
 * Photos picked for one place (a spot, or the gallery when `spot` is left out), and sending
 * them to the review queue. A spot takes one photo: picking another replaces the one waiting.
 * `autoSend` (the editable listing) sends each photo as soon as it's picked; one that takes
 * the place of a photo still in review replaces it.
 */
export function useOwnerUploads(spot?: SingleSpot, { autoSend = false }: { autoSend?: boolean } = {}) {
  const { photos, uploaderFor, added, discard, pendingCount, announce, skipsReview: publishes } = usePhotoSpots();
  // Uploads in this batch that came back approved (an admin's own business), for the message.
  const published = useRef(0);
  const [message, setMessage] = useState("");

  function tell(result: { uploaded: number; failed: number }) {
    const text = uploadResultMessage({ ...result, published: published.current });
    published.current = 0;
    setMessage(text);
    announce(text);
  }

  const queue = useUploadQueue({
    upload: uploaderFor(spot),
    logo: spot?.placement === "logo",
    onUploaded: (photo) => {
      if (photo.status === "approved") published.current += 1;
      added(photo);
      if (!autoSend || !spot) return;
      const replaced = (photos ?? []).filter((p) => p.id !== photo.id && p.status === "pending" && sameSpot(spotOf(p), spot));
      replaced.forEach((p) => void discard(p));
    },
    onAutoSent: autoSend ? tell : undefined,
  });
  const room = Math.max(0, MAX_PENDING_PHOTOS - pendingCount);
  // The in-review limit doesn't apply to photos that skip review.
  const overLimit = !publishes && queue.sendableCount > room;

  async function report(result: Promise<{ uploaded: number; failed: number }>) {
    setMessage("");
    published.current = 0;
    tell(await result);
  }

  // Full size for the one big photo; the gallery's small copies are plenty, and lighter.
  const drafts = queue.items.flatMap((item) => {
    const url = spot ? item.fullUrl : item.previewUrl;
    return url && item.state !== "blocked" ? [{ url, width: item.details?.width ?? null, height: item.details?.height ?? null }] : [];
  });

  return {
    spot: spot ?? GALLERY_SPOT,
    drafts,
    queue,
    message,
    publishes,
    room,
    overLimit,
    pendingCount,
    canSend: queue.sendableCount > 0 && !overLimit && !queue.uploading && queue.preparingCount === 0,
    addFiles(files: readonly File[]) {
      setMessage("");
      if (spot) {
        queue.items.forEach((item) => queue.remove(item.key));
        void queue.addFiles(files.slice(0, 1));
      } else {
        void queue.addFiles(files);
      }
    },
    send: () => report(queue.sendAll()),
    retry: (key: string) => report(queue.retry(key)),
  };
}

export type OwnerUploads = ReturnType<typeof useOwnerUploads>;

/**
 * Photo spots sit inside the listing wizard's forms. Enter in a caption would submit the
 * step and lose the picked photo, so here it does nothing; the send button sends.
 */
function keepEnterFromSubmitting(e: KeyboardEvent<HTMLElement>) {
  if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
}

/** The picked photos, the in-review limit, the send button and what happened. */
export function UploadQueuePanel({ uploads, listLabel }: { uploads: OwnerUploads; listLabel: string }) {
  const { queue, publishes, room, overLimit, pendingCount, canSend, message } = uploads;
  if (queue.items.length === 0 && !message) return null;

  return (
    <div className="flex flex-col gap-3" onKeyDown={keepEnterFromSubmitting}>
      {queue.items.length > 0 && (
        <ul className="flex flex-col gap-3" aria-label={listLabel}>
          {queue.items.map((item) => (
            <UploadQueueItem
              key={item.key}
              item={item}
              logo={uploads.spot.placement === "logo"}
              busy={queue.uploading}
              onCaptionChange={(caption) => queue.setCaption(item.key, caption)}
              onRemove={() => queue.remove(item.key)}
              onRetry={() => void uploads.retry(item.key)}
            />
          ))}
        </ul>
      )}

      {uploads.drafts.length > 0 && <OwnerDraftPreview spot={uploads.spot} drafts={uploads.drafts} />}

      {overLimit && (
        <p className="font-body text-[13px] text-amber-800">
          {room === 0
            ? `You already have ${MAX_PENDING_PHOTOS} photos in review. You can send more once they've been reviewed.`
            : `Up to ${MAX_PENDING_PHOTOS} photos can be in review at a time, and you have ${pendingCount} in review. Remove ${countLabel(queue.sendableCount - room, "photo", "photos")} to send the rest.`}
        </p>
      )}

      {queue.sendableCount > 0 && (
        <button
          type="button"
          onClick={() => void uploads.send()}
          disabled={!canSend}
          className="self-start rounded-[8px] bg-[#2c4a34] px-6 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
        >
          {queue.uploading
            ? "Sending…"
            : queue.preparingCount > 0
              ? "Getting photos ready…"
              : sendLabel(queue.sendableCount, publishes)}
        </button>
      )}

      {/* Shown here; announced once by PhotoSpotsProvider's status region. */}
      {message && <p className="font-body text-[13px] text-[#2c4a34]">{message}</p>}
    </div>
  );
}

/** Pick or drop photos for the gallery, check them, then send them (to review, or straight on for an admin's own business). */
export default function OwnerPhotoUploader() {
  const uploads = useOwnerUploads();
  return (
    <div className="flex flex-col gap-4">
      <PhotoDropzone onFiles={uploads.addFiles} />
      <UploadQueuePanel uploads={uploads} listLabel="Photos to send" />
    </div>
  );
}
