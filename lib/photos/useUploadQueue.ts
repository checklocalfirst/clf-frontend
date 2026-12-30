"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, ERROR_MESSAGES } from "../api";
import { IMAGE_MESSAGES, ImageCheckError, LOGO_SIZE_RULES, preparePhotoForUpload, type PhotoDetails, type PreparedPhoto } from "../compressImage";
import type { OwnerPhoto } from "./model";

/**
 * The list of photos an owner has picked but not yet sent, and the sending itself.
 *
 *   preparing → ready ──(upload)──→ uploading → (done: leaves the list)
 *            ↘ blocked                         ↘ failed ──(try again)──→ uploading
 *
 * "blocked" means the photo itself can't be used (an iPhone photo this browser can't
 * read, too small, not an image); the person can only remove it. Each file keeps its own
 * progress and error, so one bad file never hides what happened to the others.
 */

export type UploadState = "preparing" | "blocked" | "ready" | "uploading" | "failed";

export interface UploadItem {
  key: string;
  /** The original file name, to tell photos apart. */
  name: string;
  state: UploadState;
  /** Prepared file, once it's ready. */
  file: File | null;
  /** Its size, thumbnail and blur preview, sent along with it. */
  details: PhotoDetails | null;
  /** Object URL of the thumbnail (or the file, without one), for the preview. */
  previewUrl: string | null;
  /** Object URL of the full photo, for showing it large. */
  fullUrl: string | null;
  caption: string;
  /** The photo can be used, but the person should know (e.g. it's small). */
  warning: string | null;
  /** Why it can't be used (blocked), or why the upload failed (failed). */
  error: string | null;
  /** What we changed, so a converted or resized photo isn't a surprise. */
  notes: string[];
  /** 0 to 1 while uploading. */
  progress: number;
}

export type UploadFn = (
  file: File,
  caption: string,
  onProgress: (fraction: number) => void,
  details?: PhotoDetails | null
) => Promise<OwnerPhoto>;

export interface UploadBatchResult {
  uploaded: number;
  failed: number;
}

let keyCounter = 0;
function nextKey(): string {
  keyCounter += 1;
  return `upload-${keyCounter}`;
}

function notesFor(prepared: PreparedPhoto): string[] {
  const notes: string[] = [];
  if (prepared.converted) notes.push("Converted from iPhone format to JPEG.");
  if (prepared.resized) notes.push(`Resized to ${prepared.width} × ${prepared.height} px for faster upload.`);
  return notes;
}

function isSendable(item: UploadItem): item is UploadItem & { file: File } {
  return (item.state === "ready" || item.state === "failed") && item.file !== null;
}

export function useUploadQueue({
  upload,
  onUploaded,
  logo = false,
  onAutoSent,
}: {
  upload: UploadFn;
  onUploaded: (photo: OwnerPhoto) => void;
  /** Files for the logo spot: small ones are fine there. */
  logo?: boolean;
  /**
   * Send photos as soon as they're ready, and say how each batch went. One with a warning
   * (it's small) waits for the person to decide: `retry` sends it.
   */
  onAutoSent?: (result: UploadBatchResult) => void;
}) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [uploading, setUploading] = useState(false);
  // A ref as well as state, so a double click can't start two batches.
  const busy = useRef(false);
  // Thumbnail object URLs by item key, so each is freed when its item goes and none
  // outlives the page.
  const objectUrls = useRef(new Map<string, string[]>());

  useEffect(() => {
    const urls = objectUrls.current;
    return () => urls.forEach((own) => own.forEach((url) => URL.revokeObjectURL(url)));
  }, []);

  const update = useCallback((key: string, patch: Partial<UploadItem>) => {
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }, []);

  const remove = useCallback((key: string) => {
    objectUrls.current.get(key)?.forEach((url) => URL.revokeObjectURL(url));
    objectUrls.current.delete(key);
    setItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const addFiles = useCallback(
    async (files: readonly File[]) => {
      const added: UploadItem[] = files.map((file) => ({
        key: nextKey(),
        name: file.name,
        state: "preparing",
        file: null,
        details: null,
        previewUrl: null,
        fullUrl: null,
        caption: "",
        warning: null,
        error: null,
        notes: [],
        progress: 0,
      }));
      setItems((prev) => [...prev, ...added]);

      // One at a time: decoding several 12-megapixel photos at once can crash a phone's tab.
      for (const [index, file] of files.entries()) {
        const { key } = added[index];
        try {
          const prepared = await (logo ? preparePhotoForUpload(file, undefined, LOGO_SIZE_RULES) : preparePhotoForUpload(file));
          // The small thumbnail is plenty for the preview, and much lighter to show.
          const previewUrl = URL.createObjectURL(prepared.details.thumbnail ?? prepared.file);
          const fullUrl = prepared.details.thumbnail ? URL.createObjectURL(prepared.file) : previewUrl;
          objectUrls.current.set(key, [...new Set([previewUrl, fullUrl])]);
          update(key, {
            state: "ready",
            file: prepared.file,
            details: prepared.details,
            previewUrl,
            fullUrl,
            warning: prepared.warning,
            notes: notesFor(prepared),
          });
        } catch (err) {
          if (!(err instanceof ImageCheckError)) console.error(err); // a bug, not a bad photo
          update(key, {
            state: "blocked",
            error: err instanceof ImageCheckError ? err.message : IMAGE_MESSAGES.unreadable,
          });
        }
      }
    },
    [update, logo]
  );

  const sendOne = useCallback(
    async (item: UploadItem & { file: File }): Promise<boolean> => {
      update(item.key, { state: "uploading", progress: 0, error: null });
      try {
        const photo = await upload(item.file, item.caption, (progress) => update(item.key, { progress }), item.details);
        remove(item.key);
        onUploaded(photo);
        return true;
      } catch (err) {
        if (!(err instanceof ApiError)) console.error(err);
        update(item.key, {
          state: "failed",
          progress: 0,
          error: err instanceof ApiError ? err.message : ERROR_MESSAGES.generic,
        });
        return false;
      }
    },
    [onUploaded, remove, update, upload]
  );

  /** Uploads the given items one after another (gentler on mobile connections and the API's limits). */
  const run = useCallback(
    async (batch: (UploadItem & { file: File })[]): Promise<UploadBatchResult> => {
      const result = { uploaded: 0, failed: 0 };
      if (busy.current || batch.length === 0) return result;
      busy.current = true;
      setUploading(true);
      try {
        for (const item of batch) {
          if (await sendOne(item)) result.uploaded += 1;
          else result.failed += 1;
        }
      } finally {
        busy.current = false;
        setUploading(false);
      }
      return result;
    },
    [sendOne]
  );

  useEffect(() => {
    if (!onAutoSent || uploading) return;
    const batch = items.filter(isSendable).filter((item) => item.state === "ready" && !item.warning);
    if (batch.length > 0) void run(batch).then(onAutoSent);
  }, [items, uploading, run, onAutoSent]);

  const sendable = items.filter(isSendable);

  return {
    items,
    /** True while a batch is being sent. */
    uploading,
    /** Items that "Send for review" would send: ready ones, plus failed ones to retry. */
    sendableCount: sendable.length,
    /** Items still being checked or converted. */
    preparingCount: items.filter((item) => item.state === "preparing").length,
    addFiles,
    remove,
    setCaption: (key: string, caption: string) => update(key, { caption }),
    /** Sends every ready (and previously failed) photo. */
    sendAll: () => run(sendable),
    /** Sends one failed photo again. */
    retry: (key: string) => run(sendable.filter((item) => item.key === key)),
  };
}
