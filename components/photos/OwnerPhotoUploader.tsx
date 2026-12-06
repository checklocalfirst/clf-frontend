"use client";

import { useCallback, useState } from "react";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import type { OwnerPhoto } from "@/lib/photos/model";
import { MAX_PENDING_PHOTOS, uploadOwnerPhoto } from "@/lib/photos/ownerPhotos";
import { useUploadQueue, type UploadBatchResult, type UploadFn } from "@/lib/photos/useUploadQueue";
import PhotoDropzone from "./PhotoDropzone";
import UploadQueueItem from "./UploadQueueItem";

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function batchMessage({ uploaded, failed }: UploadBatchResult): string {
  const parts: string[] = [];
  if (uploaded > 0) {
    parts.push(
      `${plural(uploaded, "photo", "photos")} sent. ${uploaded === 1 ? "It's" : "They're"} in review now, and we'll email you once it's done.`
    );
  }
  if (failed > 0) {
    parts.push(`${plural(failed, "photo", "photos")} couldn't be uploaded. The message under each one says why.`);
  }
  return parts.join(" ");
}

/** Pick or drop photos, check them, then send them to the review queue. */
export default function OwnerPhotoUploader({
  slug,
  pendingCount,
  onUploaded,
}: {
  slug: string;
  /** Photos already in review, for the API's per-business limit. */
  pendingCount: number;
  onUploaded: (photo: OwnerPhoto) => void;
}) {
  const token = useToken();
  const upload = useCallback<UploadFn>(
    async (file, caption, onProgress, details) => {
      if (!token) throw new ApiError(401, "Your session has ended. Log in again to upload photos.");
      return uploadOwnerPhoto(token, slug, file, { caption, details, onProgress });
    },
    [token, slug]
  );
  const queue = useUploadQueue({ upload, onUploaded });
  const [message, setMessage] = useState("");

  const room = Math.max(0, MAX_PENDING_PHOTOS - pendingCount);
  const overLimit = queue.sendableCount > room;
  const canSend = queue.sendableCount > 0 && !overLimit && !queue.uploading && queue.preparingCount === 0;

  async function handleSend() {
    setMessage("");
    setMessage(batchMessage(await queue.sendAll()));
  }

  async function handleRetry(key: string) {
    setMessage("");
    setMessage(batchMessage(await queue.retry(key)));
  }

  return (
    <div className="flex flex-col gap-4">
      <PhotoDropzone
        onFiles={(files) => {
          setMessage("");
          void queue.addFiles(files);
        }}
      />

      {queue.items.length > 0 && (
        <ul className="flex flex-col gap-3" aria-label="Photos to send">
          {queue.items.map((item) => (
            <UploadQueueItem
              key={item.key}
              item={item}
              busy={queue.uploading}
              onCaptionChange={(caption) => queue.setCaption(item.key, caption)}
              onRemove={() => queue.remove(item.key)}
              onRetry={() => void handleRetry(item.key)}
            />
          ))}
        </ul>
      )}

      {overLimit && (
        <p className="font-body text-[13px] text-amber-800">
          {room === 0
            ? `You already have ${MAX_PENDING_PHOTOS} photos in review. You can send more once they've been reviewed.`
            : `Up to ${MAX_PENDING_PHOTOS} photos can be in review at a time, and you have ${pendingCount} in review. Remove ${plural(queue.sendableCount - room, "photo", "photos")} to send the rest.`}
        </p>
      )}

      {queue.sendableCount > 0 && (
        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={!canSend}
          className="self-start rounded-[8px] bg-[#2c4a34] px-6 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
        >
          {queue.uploading
            ? "Sending…"
            : queue.preparingCount > 0
              ? "Getting photos ready…"
              : `Send ${plural(queue.sendableCount, "photo", "photos")} for review`}
        </button>
      )}

      {/* Always rendered (even empty), so screen readers announce the result when it appears. */}
      <p role="status" className="font-body text-[13px] text-[#2c4a34]">
        {message}
      </p>
    </div>
  );
}
