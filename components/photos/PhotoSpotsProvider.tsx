"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError, ERROR_MESSAGES } from "@/lib/api";
import { canUseBusinessDashboard, useAuth, useToken } from "@/lib/auth";
import {
  countByStatus,
  isSingleSpot,
  sameSpot,
  singleSpotsFor,
  spotKey,
  spotLabel,
  spotOf,
  GALLERY_SPOT,
  type OwnerPhoto,
  type PhotoSpot,
  type SingleSpot,
} from "@/lib/photos/model";
import { focalColumns, type FocalPoint } from "@/lib/photos/focus";
import { logoColumns } from "@/lib/photos/logoShape";
import { deleteOwnerPhoto, listOwnerPhotos, moveOwnerPhoto, reorderOwnerPhotos, setOwnerPhotoFocus, uploadOwnerPhoto } from "@/lib/photos/ownerPhotos";
import LogoFramer from "./LogoFramer";
import PhotoFramer, { shapesForPlacement } from "./PhotoFramer";
import { applyMove, arrangePhotos, photoNames, type PhotoArrangement } from "@/lib/photos/spots";
import type { UploadFn } from "@/lib/photos/useUploadQueue";
import { useApiResource } from "@/lib/useApiResource";

const DELETE_BODY: Record<OwnerPhoto["status"], string> = {
  pending: "It won't be reviewed, and you can't undo this.",
  approved: "It comes off your public listing straight away, and you can't undo this.",
  rejected: "You can't undo this.",
};

/**
 * An admin who owns a business is its reviewer too: the API puts their photos straight onto
 * the listing, with no review queue and no in-review limit. Same rule as the account menu's
 * business dashboard (canUseBusinessDashboard), narrowed to admins.
 */
export function useOwnPhotosSkipReview(): boolean {
  const { user } = useAuth();
  return user?.accountType === "admin" && canUseBusinessDashboard(user);
}

export interface PhotoSpotsValue {
  /** The listing's single spots: main photo, owner portrait, and one per milestone on Premium. */
  spots: SingleSpot[];
  photos: OwnerPhoto[] | null;
  /** Which photo is where. Null until the photos have loaded. */
  arrangement: PhotoArrangement | null;
  loading: boolean;
  error: string | null;
  /** Photos in review, for the API's limit of 20. */
  pendingCount: number;
  /** True when new photos go straight onto the listing (an admin's own business): useOwnPhotosSkipReview. */
  skipsReview: boolean;
  /** The photo's name for alt text and buttons, unique on the page (photoNames). */
  nameOf: (photo: OwnerPhoto) => string;
  /** An upload function for useUploadQueue, aimed at `spot`. None means the gallery. */
  uploaderFor: (spot?: SingleSpot) => UploadFn;
  /** Adds a just-uploaded photo to the list. */
  added: (photo: OwnerPhoto) => void;
  /** Moves an approved photo; says what happened, and focuses where it went. */
  move: (photo: OwnerPhoto, to: PhotoSpot) => Promise<void>;
  /** Asks first, then deletes. */
  remove: (photo: OwnerPhoto) => void;
  /** Takes back a photo in review that a newer one replaces, without asking. */
  discard: (photo: OwnerPhoto) => Promise<void>;
  /** Opens "Adjust": choose which part of an approved photo its frames show. */
  adjust: (photo: OwnerPhoto) => void;
  /**
   * Puts the gallery in this order, on screen at once and then saved. `moved` is a photo
   * dragged in from a spot, which moves to the gallery first.
   */
  reorderGallery: (ids: number[], moved?: OwnerPhoto) => Promise<void>;
  /** Says something to screen-reader users (toasts aren't announced). */
  announce: (message: string) => void;
  /**
   * A ref for a spot's (or the gallery's) container, so a move can focus where the photo went,
   * or where it came from when that place isn't on this page (a wizard step shows one spot).
   */
  focusTarget: (spot: PhotoSpot) => (element: HTMLElement | null) => void;
}

const PhotoSpotsContext = createContext<PhotoSpotsValue | null>(null);

/** The photos and actions of the nearest PhotoSpotsProvider. */
export function usePhotoSpots(): PhotoSpotsValue {
  const value = useContext(PhotoSpotsContext);
  if (!value) {
    throw new Error("Photo spots need a <PhotoSpotsProvider> around them (in the listing wizard: withPhotoSpots).");
  }
  return value;
}

/** What a move did, including the spot it emptied, so taking a photo from one spot for another is never silent. */
export function moveMessage(photo: OwnerPhoto, to: PhotoSpot, replaced: boolean): string {
  const from = spotOf(photo);
  const emptied = from && isSingleSpot(from) && !sameSpot(from, to) ? ` The ${spotLabel(from).toLowerCase()} location is empty now.` : "";
  if (!isSingleSpot(to)) return `Moved to the gallery.${emptied}`;
  const now = `Now your ${spotLabel(to).toLowerCase()}.`;
  return `${now}${replaced ? " The photo that was there is now in the gallery." : ""}${emptied}`;
}

/**
 * Loads the owner's photos once and shares them, with upload, move and delete, with every
 * PhotoSpot, the gallery and the uploader inside it (PLAN §13). Used by /dashboard/photos and
 * by the listing wizard's photos, "Meet the owner" and timeline steps.
 */
export default function PhotoSpotsProvider({ slug, premium, children }: { slug: string; premium: boolean; children: ReactNode }) {
  const token = useToken();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: photos, loading, error, setData: setPhotos, refetch } = useApiResource<OwnerPhoto[]>((t) => listOwnerPhotos(t, slug), [slug]);
  const [announcement, setAnnouncement] = useState("");
  const focusTargets = useRef(new Map<string, HTMLElement>());

  const spots = useMemo(() => singleSpotsFor(premium), [premium]);
  const arrangement = useMemo(() => (photos ? arrangePhotos(photos, spots) : null), [photos, spots]);
  const names = useMemo(() => (arrangement ? photoNames(arrangement) : new Map<number, string>()), [arrangement]);
  const nameOf = useCallback((photo: OwnerPhoto) => names.get(photo.id) ?? (photo.caption?.trim() || "Your photo"), [names]);
  const skipsReview = useOwnPhotosSkipReview();

  const uploaderFor = useCallback(
    (spot?: SingleSpot): UploadFn =>
      async (file, caption, onProgress, details) => {
        if (!token) throw new ApiError(401, "Your session has ended. Log in again to upload photos.");
        return uploadOwnerPhoto(token, slug, file, { caption, details, onProgress, spot });
      },
    [token, slug]
  );

  const focusTarget = useCallback(
    (spot: PhotoSpot) => (element: HTMLElement | null) => {
      if (element) focusTargets.current.set(spotKey(spot), element);
      else focusTargets.current.delete(spotKey(spot));
    },
    []
  );

  const added = useCallback((photo: OwnerPhoto) => setPhotos((prev) => [photo, ...(prev ?? [])]), [setPhotos]);

  const move = useCallback(
    async (photo: OwnerPhoto, to: PhotoSpot) => {
      if (!token) return;
      try {
        const { movedToGalleryId } = await moveOwnerPhoto(token, slug, photo.id, to);
        setPhotos((prev) => (prev ? applyMove(prev, photo.id, to) : prev));
        const message = moveMessage(photo, to, movedToGalleryId !== null);
        setAnnouncement(message);
        toast.success(message);
        // The Move button that was used has gone with the photo; keep keyboard users' place.
        const from = spotOf(photo) ?? GALLERY_SPOT;
        (focusTargets.current.get(spotKey(to)) ?? focusTargets.current.get(spotKey(from)))?.focus();
      } catch (err) {
        if (!(err instanceof ApiError)) console.error(err); // a bug, not a refusal
        const message = err instanceof ApiError ? err.message : ERROR_MESSAGES.generic;
        setAnnouncement(message);
        toast.error(message);
      }
    },
    [token, slug, setPhotos, toast]
  );

  const discard = useCallback(
    async (photo: OwnerPhoto) => {
      if (!token) return;
      try {
        await deleteOwnerPhoto(token, slug, photo.id);
        setPhotos((prev) => prev?.filter((p) => p.id !== photo.id) ?? null);
      } catch (err) {
        // Harmless: the newest photo still shows, and our team sees both.
        if (!(err instanceof ApiError)) console.error(err);
      }
    },
    [token, slug, setPhotos]
  );

  const remove = useCallback(
    (photo: OwnerPhoto) => {
      confirm.ask({
        title: "Delete this photo?",
        body: DELETE_BODY[photo.status],
        confirmLabel: "Delete",
        onConfirm: async () => {
          if (!token) return;
          await deleteOwnerPhoto(token, slug, photo.id);
          setPhotos((prev) => prev?.filter((p) => p.id !== photo.id) ?? null);
          toast.success("Photo deleted.");
        },
      });
    },
    [confirm, token, slug, setPhotos, toast]
  );

  const [adjusting, setAdjusting] = useState<OwnerPhoto | null>(null);

  const saveFocus = useCallback(
    async (photo: OwnerPhoto, point: FocalPoint | null) => {
      if (!token) return;
      try {
        const logo = photo.placement === "logo";
        const columns = logo ? logoColumns(point) : focalColumns(point);
        await setOwnerPhotoFocus(token, slug, photo.id, columns);
        setPhotos((prev) => prev?.map((p) => (p.id === photo.id ? { ...p, ...columns } : p)) ?? prev);
        const message = logo
          ? "Saved. Your listing now shows your logo this way."
          : point
            ? "Saved. Your listing now shows this part of the photo."
            : "Saved. The photo is centered again.";
        setAnnouncement(message);
        toast.success(message);
      } catch (err) {
        const message = err instanceof ApiError ? err.message : ERROR_MESSAGES.generic;
        setAnnouncement(message);
        toast.error(message);
        throw err; // keeps the Adjust window open
      }
    },
    [token, slug, setPhotos, toast]
  );

  const reorderGallery = useCallback(
    async (ids: number[], moved?: OwnerPhoto) => {
      if (!token) return;
      const rank = new Map(ids.map((id, index) => [id, index]));
      // On screen at once: the gallery is shown in list order, so sort the list.
      setPhotos((prev) => {
        if (!prev) return prev;
        const next = moved ? applyMove(prev, moved.id, GALLERY_SPOT) : [...prev];
        return next.sort((a, b) => (rank.get(a.id) ?? -1) - (rank.get(b.id) ?? -1));
      });
      try {
        if (moved) await moveOwnerPhoto(token, slug, moved.id, GALLERY_SPOT);
        setPhotos(await reorderOwnerPhotos(token, slug, ids));
        const message = moved ? "Moved to the gallery." : "Gallery order saved.";
        setAnnouncement(message);
        toast.success(message);
      } catch (err) {
        const message = err instanceof ApiError ? err.message : ERROR_MESSAGES.generic;
        setAnnouncement(message);
        toast.error(message);
        refetch();
      }
    },
    [token, slug, setPhotos, toast, refetch]
  );

  const adjustingSrc = adjusting ? (adjusting.full_url ?? adjusting.preview_url) : null;

  const value: PhotoSpotsValue = {
    spots,
    photos,
    arrangement,
    loading,
    error,
    pendingCount: photos ? countByStatus(photos).pending : 0,
    skipsReview,
    nameOf,
    uploaderFor,
    added,
    move,
    remove,
    discard,
    adjust: setAdjusting,
    reorderGallery,
    announce: setAnnouncement,
    focusTarget,
  };

  return (
    <PhotoSpotsContext.Provider value={value}>
      {children}
      {/* Toasts aren't announced, so moves and uploads are said here, once for the page. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {confirm.dialog}
      {adjusting && adjustingSrc && adjusting.placement === "logo" && (
        <LogoFramer src={adjustingSrc} photo={adjusting} onSave={(point) => saveFocus(adjusting, point)} onClose={() => setAdjusting(null)} />
      )}
      {adjusting && adjustingSrc && adjusting.placement !== "logo" && (
        <PhotoFramer
          src={adjustingSrc}
          name={nameOf(adjusting)}
          photo={adjusting}
          shapes={shapesForPlacement(adjusting.placement)}
          onSave={(point) => saveFocus(adjusting, point)}
          onClose={() => setAdjusting(null)}
        />
      )}
    </PhotoSpotsContext.Provider>
  );
}
