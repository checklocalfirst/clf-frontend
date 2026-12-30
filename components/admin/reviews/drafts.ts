/**
 * The decisions an admin is making on the Reviews page, before they're saved.
 *
 * Every item (a new listing, a photo, a suggested edit) is either **waiting** or
 * **ready to send**. A complete decision moves it to Ready at once; "Change" moves it back
 * with its draft kept. Only Ready items go in the one POST /admin/reviews, and the API
 * emails each owner once about all of them. Drafts and the Ready list are kept for the
 * browser tab, so a reload loses nothing.
 *
 * A photo's draft is PhotoReviewCard's `{ decision, spot, note }`: Approve starts with the
 * spot the owner asked for (a milestone included), and `draftToDecision` turns it into the
 * API's `{ placement, timeline_slot }`.
 *
 * Listing and text drafts remember the version they were decided on (`base_version`,
 * `base_submitted_at`), and that is what the batch sends, so the API refuses a decision on
 * words the owner has changed since. Drafts outlive a reload, so after one a draft whose
 * version no longer matches the queue is "changed since" (`changedSinceDecided`): it leaves
 * Ready and waits with a notice, its note or rewrite kept, until the admin decides again.
 */
import { ADMIN_FIELD_LABELS, type ListingDecision, type ReviewBatch, type ReviewCard, type TextDecision } from "@/lib/admin/reviews";
import { requestedSpot } from "@/lib/admin/photos";
import { spotFromKey, spotLabel, type PhotoSpot } from "@/lib/photos/model";
import { draftToDecision, type DecisionDraft } from "../PhotoReviewCard";

export interface ListingDraft {
  decision: "approve" | "needs_changes";
  /** Required to send it back; emailed to the owner. */
  note: string;
  /** Approve: the email the owner gets, checked by the admin. Null when the API didn't offer one. */
  message: string | null;
  /** The listing's text_version this was decided on. */
  base_version: string;
}

export interface TextDraft {
  action: "publish" | "dismiss" | null;
  /** The text to publish: starts as the owner's words. */
  value: string;
  /** Required to dismiss; emailed to the owner. */
  note: string;
  /** The edit's submitted_at when this draft was started (the owner's words it answers). */
  base_submitted_at: string;
}

export interface Drafts {
  /** By business id. */
  listings: Record<number, ListingDraft>;
  /** By photo id. */
  photos: Record<number, DecisionDraft>;
  /** By edit id. Kept while undecided, so a rewrite isn't lost. */
  text: Record<number, TextDraft>;
}

export const NO_DRAFTS: Drafts = { listings: {}, photos: {}, text: {} };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function savedPhotoDraft(value: unknown): DecisionDraft | null {
  if (!isRecord(value) || !isRecord(value.spot) || typeof value.note !== "string") return null;
  if (value.decision !== "approve" && value.decision !== "reject") return null;
  const { placement, slot } = value.spot;
  const spot = spotFromKey(placement === "timeline" ? `timeline-${String(slot)}` : String(placement));
  return spot && spot.placement === placement ? { decision: value.decision, spot, note: value.note } : null;
}

/** Each well-formed entry of a saved `{ [id]: draft }` record. */
function savedRecord<T>(value: unknown, read: (saved: unknown) => T | null): Record<number, T> {
  const drafts: Record<number, T> = {};
  if (!isRecord(value)) return drafts;
  for (const [id, saved] of Object.entries(value)) {
    const draft = read(saved);
    if (draft) drafts[Number(id)] = draft;
  }
  return drafts;
}

/**
 * Photo drafts kept in sessionStorage. One in another shape (from before photo spots, or
 * damaged) is dropped, so its photo simply waits for a decision again.
 */
export function savedPhotoDrafts(value: unknown): Drafts["photos"] {
  return savedRecord(value, savedPhotoDraft);
}

const text = (value: unknown): string => (typeof value === "string" ? value : "");

/**
 * Listing drafts kept in sessionStorage. One saved before versions were kept has an empty
 * `base_version`, so it counts as changed since and waits for a fresh decision.
 */
export function savedListingDrafts(value: unknown): Drafts["listings"] {
  return savedRecord(value, (saved) =>
    isRecord(saved) && (saved.decision === "approve" || saved.decision === "needs_changes")
      ? { decision: saved.decision, note: text(saved.note), message: typeof saved.message === "string" ? saved.message : null, base_version: text(saved.base_version) }
      : null
  );
}

/** Text drafts kept in sessionStorage; like listings, one without its base counts as changed since. */
export function savedTextDrafts(value: unknown): Drafts["text"] {
  return savedRecord(value, (saved) =>
    isRecord(saved)
      ? {
          action: saved.action === "publish" || saved.action === "dismiss" ? saved.action : null,
          value: text(saved.value),
          note: text(saved.note),
          base_submitted_at: text(saved.base_submitted_at),
        }
      : null
  );
}

/** Two API timestamps for the same moment, however they're written. */
function sameMoment(a: string, b: string): boolean {
  const [x, y] = [Date.parse(a), Date.parse(b)];
  return Number.isNaN(x) || Number.isNaN(y) ? a === b : x === y;
}

export const CHANGED_SINCE_NOTICES = {
  listing: "This listing changed after you decided. Check the full listing again, then decide.",
  text: "The owner changed this text after you started. Your draft is kept: check it against their latest words, then decide again.",
} as const;

/**
 * Items whose draft was made on an older version than the queue now shows, with the notice
 * to show on each. They are never sent and never shown as Ready until decided again.
 */
export function changedSinceDecided(cards: readonly ReviewCard[], drafts: Drafts): Map<ItemKey, string> {
  const changed = new Map<ItemKey, string>();
  for (const card of cards) {
    const listingDraft = drafts.listings[card.business.id];
    if (card.listing && listingDraft && listingDraft.base_version !== card.listing.text_version) {
      changed.set(itemKey.listing(card.business.id), CHANGED_SINCE_NOTICES.listing);
    }
    for (const edit of card.text_edits) {
      const draft = drafts.text[edit.id];
      if (draft && !sameMoment(draft.base_submitted_at, edit.submitted_at)) changed.set(itemKey.text(edit.id), CHANGED_SINCE_NOTICES.text);
    }
  }
  return changed;
}

/** One item on the page: `listing:<business id>`, `photo:<photo id>` or `text:<edit id>`. */
export type ItemKey = `listing:${number}` | `photo:${number}` | `text:${number}`;

export const itemKey = {
  listing: (businessId: number): ItemKey => `listing:${businessId}`,
  photo: (photoId: number): ItemKey => `photo:${photoId}`,
  text: (editId: number): ItemKey => `text:${editId}`,
};

export function isItemKey(value: unknown): value is ItemKey {
  return typeof value === "string" && /^(listing|photo|text):\d+$/.test(value);
}

export const NOTE_MESSAGES = {
  listing: "Write a note so the owner knows what to change.",
  message: "Write the email to the owner.",
  photo: "Write a note so the owner knows what to change.",
  dismiss: "Write a reason for the owner.",
  value: "Enter the text to publish, or dismiss the edit.",
} as const;

export const fieldIds = {
  listingNote: (businessId: number) => `review-listing-note-${businessId}`,
  photoNote: (photoId: number) => `review-note-${photoId}`,
  textValue: (editId: number) => `review-text-value-${editId}`,
  textNote: (editId: number) => `review-text-note-${editId}`,
};

/** Why an item's decision can't go to Ready yet; null when it's complete. */
export function incompleteReason(key: ItemKey, drafts: Drafts): string | null {
  const [kind, raw] = key.split(":") as [string, string];
  const id = Number(raw);
  if (kind === "listing") {
    const draft = drafts.listings[id];
    if (!draft) return "Choose Approve or Needs changes.";
    if (draft.decision === "approve") return draft.message !== null && !draft.message.trim() ? NOTE_MESSAGES.message : null;
    return draft.note.trim() ? null : NOTE_MESSAGES.listing;
  }
  if (kind === "photo") {
    const draft = drafts.photos[id];
    if (!draft) return "Choose Approve or Decline.";
    return draft.decision === "reject" && !draft.note.trim() ? NOTE_MESSAGES.photo : null;
  }
  const draft = drafts.text[id];
  if (!draft?.action) return "Choose Publish or Dismiss.";
  if (draft.action === "publish") return draft.value.trim() ? null : NOTE_MESSAGES.value;
  return draft.note.trim() ? null : NOTE_MESSAGES.dismiss;
}

/** The cards with only their waiting items; a card with nothing left is dropped. */
export function waitingCards(cards: readonly ReviewCard[], ready: ReadonlySet<ItemKey>): ReviewCard[] {
  return cards.flatMap((card) => {
    const listing = card.listing && !ready.has(itemKey.listing(card.business.id)) ? card.listing : null;
    const photos = card.photos.filter((photo) => !ready.has(itemKey.photo(photo.id)));
    const text_edits = card.text_edits.filter((edit) => !ready.has(itemKey.text(edit.id)));
    return listing || photos.length > 0 || text_edits.length > 0 ? [{ ...card, listing, photos, text_edits }] : [];
  });
}

/** Undecided items per filter chip. */
export function waitingCounts(cards: readonly ReviewCard[]): { all: number; listings: number; photos: number; text: number } {
  const listings = cards.filter((card) => card.listing).length;
  const photos = cards.reduce((sum, card) => sum + card.photos.length, 0);
  const text = cards.reduce((sum, card) => sum + card.text_edits.length, 0);
  return { all: listings + photos + text, listings, photos, text };
}

function photoDecisionText(spot: PhotoSpot): string {
  return spot.placement === "gallery" ? "Approved for the gallery" : `Approved as ${spotLabel(spot).toLowerCase()}`;
}

/** One decided item, as the Ready list shows it. */
export interface ReadyItem {
  key: ItemKey;
  /**
   * What it is: "New listing", the field's name, or for a photo its business, the spot its
   * owner asked for and its caption ("Photo · Juniper Lane · Main photo · “Front”").
   */
  subject: string;
  /** The line's accessible name: the subject, with the business when it doesn't say it. */
  label: string;
  /** A signed preview for photos. */
  thumbnail: string | null;
  /** The decision in words, e.g. "Approved as main photo" or "Approved as milestone 2 photo". */
  decision: string;
  /** The note or reason the owner will read. */
  note: string | null;
  approved: boolean;
}

export interface ReadyGroup {
  business: ReviewCard["business"];
  items: ReadyItem[];
}

/** The Ready items, grouped by business in the page's order (listing, photos, text). */
export function readyGroups(cards: readonly ReviewCard[], drafts: Drafts, ready: ReadonlySet<ItemKey>): ReadyGroup[] {
  return cards.flatMap((card) => {
    const items: ReadyItem[] = [];
    const ofBusiness = (subject: string) => `${card.business.name}: ${subject}`;
    const listingDraft = drafts.listings[card.business.id];
    if (card.listing && listingDraft && ready.has(itemKey.listing(card.business.id))) {
      const approved = listingDraft.decision === "approve";
      items.push({
        key: itemKey.listing(card.business.id),
        subject: "New listing",
        label: ofBusiness("New listing"),
        thumbnail: null,
        decision: approved ? "Approved: the listing goes live" : "Needs changes",
        note: approved ? (listingDraft.message?.trim() ?? null) : listingDraft.note.trim(),
        approved,
      });
    }
    for (const photo of card.photos) {
      const draft = drafts.photos[photo.id];
      if (!draft || !ready.has(itemKey.photo(photo.id))) continue;
      const approved = draft.decision === "approve";
      // Photos look alike in a list: say whose, and which spot it was sent for.
      const subject = ["Photo", card.business.name, spotLabel(requestedSpot(photo)), photo.caption && `“${photo.caption}”`]
        .filter(Boolean)
        .join(" · ");
      items.push({
        key: itemKey.photo(photo.id),
        subject,
        label: subject,
        thumbnail: photo.preview_url,
        decision: approved ? photoDecisionText(draft.spot) : "Not approved",
        note: approved ? null : draft.note.trim(),
        approved,
      });
    }
    for (const edit of card.text_edits) {
      const draft = drafts.text[edit.id];
      if (!draft?.action || !ready.has(itemKey.text(edit.id))) continue;
      const label = ADMIN_FIELD_LABELS[edit.field];
      const publish = draft.action === "publish";
      const polished = publish && draft.value.trim() !== edit.owner_value.trim();
      items.push({
        key: itemKey.text(edit.id),
        subject: label,
        label: ofBusiness(label),
        thumbnail: null,
        decision: publish ? `Publish edit to ${label}${polished ? " (polished)" : ""}` : `Dismiss edit to ${label}`,
        note: publish ? null : draft.note.trim(),
        approved: publish,
      });
    }
    return items.length > 0 ? [{ business: card.business, items }] : [];
  });
}

export interface PlannedBatch {
  batch: ReviewBatch;
  /** The API's path for each decision's note or text (`photos.0.note`), to place its errors. */
  fields: { name: string; key: ItemKey }[];
  /** Every item in the batch, in order. */
  keys: ItemKey[];
  /** Approve, publish: true. Needs changes, decline, dismiss: false. */
  approved: Map<ItemKey, boolean>;
}

/** The one POST /admin/reviews for every Ready item that's still complete and not changed since. */
export function planBatch(cards: readonly ReviewCard[], drafts: Drafts, ready: ReadonlySet<ItemKey>): PlannedBatch {
  const batch: ReviewBatch = { listings: [], photos: [], text_edits: [] };
  const fields: PlannedBatch["fields"] = [];
  const keys: ItemKey[] = [];
  const approved = new Map<ItemKey, boolean>();
  const changed = changedSinceDecided(cards, drafts);
  const include = (key: ItemKey) => ready.has(key) && !changed.has(key) && incompleteReason(key, drafts) === null;

  for (const card of cards) {
    const { business } = card;
    const listingKey = itemKey.listing(business.id);
    const listingDraft = drafts.listings[business.id];
    if (card.listing && listingDraft && include(listingKey)) {
      const at = `listings.${batch.listings.length}`;
      fields.push({ name: `${at}.note`, key: listingKey }, { name: `${at}.message`, key: listingKey });
      // The version decided on, not the one on the page now: see changedSinceDecided.
      const decision: ListingDecision =
        listingDraft.decision === "approve"
          ? {
              business_id: business.id,
              decision: "approve",
              ...(listingDraft.base_version ? { text_version: listingDraft.base_version } : {}),
              ...(listingDraft.message ? { message: listingDraft.message.trim() } : {}),
            }
          : { business_id: business.id, decision: "needs_changes", note: listingDraft.note.trim() };
      batch.listings.push(decision);
      keys.push(listingKey);
      approved.set(listingKey, listingDraft.decision === "approve");
    }

    for (const photo of card.photos) {
      const key = itemKey.photo(photo.id);
      const draft = drafts.photos[photo.id];
      if (!draft || !include(key)) continue;
      fields.push({ name: `photos.${batch.photos.length}.note`, key });
      batch.photos.push(draftToDecision(photo.id, draft));
      keys.push(key);
      approved.set(key, draft.decision === "approve");
    }

    for (const edit of card.text_edits) {
      const key = itemKey.text(edit.id);
      const draft = drafts.text[edit.id];
      if (!draft?.action || !include(key)) continue;
      const index = batch.text_edits.length;
      fields.push({ name: `text_edits.${index}.value`, key }, { name: `text_edits.${index}.note`, key });
      // The owner's version the draft answers: the API refuses if they changed the text since.
      const decision: TextDecision =
        draft.action === "publish"
          ? { id: edit.id, action: "publish", value: draft.value.trim(), submitted_at: draft.base_submitted_at }
          : { id: edit.id, action: "dismiss", note: draft.note.trim(), submitted_at: draft.base_submitted_at };
      batch.text_edits.push(decision);
      keys.push(key);
      approved.set(key, draft.action === "publish");
    }
  }
  return { batch, fields, keys, approved };
}

/** Drops the given items' drafts (after they were saved). */
export function withoutDrafts(drafts: Drafts, keys: Iterable<ItemKey>): Drafts {
  const next: Drafts = { listings: { ...drafts.listings }, photos: { ...drafts.photos }, text: { ...drafts.text } };
  for (const key of keys) {
    const [kind, raw] = key.split(":") as [string, string];
    const id = Number(raw);
    if (kind === "listing") delete next.listings[id];
    else if (kind === "photo") delete next.photos[id];
    else delete next.text[id];
  }
  return next;
}
