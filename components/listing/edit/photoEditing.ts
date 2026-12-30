import type { CardPhoto } from "@/lib/directory";
import type { PhotoSpot, SingleSpot } from "@/lib/photos/model";

/** What a photo on the editable listing is doing. "held": usable, but the person should decide first (it's small). */
export type SlotState = "live" | "review" | "sending" | "held" | "failed";

export interface SlotAction {
  label: string;
  /** Says which photo, when several buttons on the page share a label. Starts with the label. */
  name: string;
  run: () => void;
  disabled?: boolean;
}

/** One photo as the editable listing shows it. */
export interface SlotPhoto {
  key: string;
  /** Its id once it's saved, to drag it somewhere else. Null while it's on its way. */
  id: number | null;
  /** For alt text and buttons: "Main photo", "Gallery photo 2". */
  name: string;
  /** Null while the file is being read, or when it couldn't be. */
  card: CardPhoto | null;
  state: SlotState;
  /** Beside the state: how far the upload is, a warning, or what went wrong. */
  note?: string | null;
  actions: SlotAction[];
  /** Where it can go instead. Only live photos move. */
  moves: PhotoSpot[];
}

/**
 * The photos of a listing and what can be done with them. The owner's pages and the admin
 * page each make one (they save differently), and EditableListing draws it.
 */
export interface PhotoEditing {
  /** The photo in a place that holds one, and a line about the place (e.g. why the last one wasn't used). */
  at: (spot: SingleSpot) => { photo: SlotPhoto | null; note?: string | null };
  /** The gallery in listing order, then photos in review or on their way. */
  gallery: SlotPhoto[];
  /** False while uploads are running that a new one would get in the way of. */
  canAdd: (spot: PhotoSpot) => boolean;
  /** `beforeIndex`: dropped so they land before the live gallery photo now there. */
  add: (files: File[], spot: PhotoSpot, beforeIndex?: number) => void;
  move: (photoId: number, to: PhotoSpot) => void;
  /** A photo dropped between gallery photos: it may come from the gallery or from another place. */
  moveInGallery: (photoId: number, beforeIndex: number) => void;
}
