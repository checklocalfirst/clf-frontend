/**
 * The decisions an admin is making on the Reviews page, before the batch is sent, and
 * how they become one POST /admin/reviews. Field names are the API's own paths
 * (`listings.0.note`), so its validation errors land on the same boxes as ours.
 */
import type { ListingDecision, ReviewBatch, ReviewCard, TextDecision } from "@/lib/admin/reviews";
import type { ReviewDecision } from "@/lib/admin/photos";
import type { DecisionDraft } from "../PhotoReviewCard";

export interface ListingDraft {
  decision: "approve" | "needs_changes";
  /** Required to send it back; emailed to the owner. */
  note: string;
}

export interface TextDraft {
  action: "publish" | "dismiss" | null;
  /** The text to publish: starts as the owner's words. */
  value: string;
  /** Required to dismiss; emailed to the owner. */
  note: string;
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

export const NOTE_MESSAGES = {
  listing: "Write a note so the owner knows what to change.",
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

/** A field the form knows: the API path, a label for the error summary, and its input's id. */
export interface BatchField {
  name: string;
  label: string;
  id: string;
}

export interface PlannedBatch {
  batch: ReviewBatch;
  /** Every field the batch's errors could name. */
  fields: BatchField[];
  /** Notes or text the admin still has to write, by field name. */
  missing: Record<string, string>;
  /** What each decision was about, to report the outcome. */
  items: {
    listings: { businessId: number; name: string; decision: ListingDraft["decision"] }[];
    photos: { photoId: number; name: string; decision: DecisionDraft["decision"] }[];
    text: { editId: number; name: string; action: "publish" | "dismiss"; polished: boolean }[];
  };
}

/** The batch for every decision made, in the page's order (card by card: listing, photos, text). */
export function planBatch(cards: readonly ReviewCard[], drafts: Drafts): PlannedBatch {
  const batch: ReviewBatch = { listings: [], photos: [], text_edits: [] };
  const fields: BatchField[] = [];
  const missing: Record<string, string> = {};
  const items: PlannedBatch["items"] = { listings: [], photos: [], text: [] };

  for (const card of cards) {
    const { business } = card;
    const listingDraft = card.listing ? drafts.listings[business.id] : undefined;
    if (listingDraft) {
      const name = `listings.${batch.listings.length}.note`;
      fields.push({ name, label: `Note for ${business.name}`, id: fieldIds.listingNote(business.id) });
      let decision: ListingDecision = { business_id: business.id, decision: "approve" };
      if (listingDraft.decision === "needs_changes") {
        const note = listingDraft.note.trim();
        if (!note) missing[name] = NOTE_MESSAGES.listing;
        decision = { business_id: business.id, decision: "needs_changes", note };
      }
      batch.listings.push(decision);
      items.listings.push({ businessId: business.id, name: business.name, decision: listingDraft.decision });
    }

    for (const photo of card.photos) {
      const draft = drafts.photos[photo.id];
      if (!draft) continue;
      const name = `photos.${batch.photos.length}.note`;
      fields.push({ name, label: `Note for the ${business.name} photo`, id: fieldIds.photoNote(photo.id) });
      let decision: ReviewDecision = { photo_id: photo.id, decision: "approve", placement: draft.placement };
      if (draft.decision === "reject") {
        const note = draft.note.trim();
        if (!note) missing[name] = NOTE_MESSAGES.photo;
        decision = { photo_id: photo.id, decision: "reject", note };
      }
      batch.photos.push(decision);
      items.photos.push({ photoId: photo.id, name: business.name, decision: draft.decision });
    }

    for (const edit of card.text_edits) {
      const draft = drafts.text[edit.id];
      if (!draft?.action) continue;
      const index = batch.text_edits.length;
      const label = `${business.name} edit`;
      fields.push({ name: `text_edits.${index}.value`, label: `Text for the ${label}`, id: fieldIds.textValue(edit.id) });
      fields.push({ name: `text_edits.${index}.note`, label: `Reason for the ${label}`, id: fieldIds.textNote(edit.id) });
      let decision: TextDecision;
      if (draft.action === "publish") {
        const value = draft.value.trim();
        if (!value) missing[`text_edits.${index}.value`] = NOTE_MESSAGES.value;
        decision = { id: edit.id, action: "publish", value, submitted_at: edit.submitted_at };
      } else {
        const note = draft.note.trim();
        if (!note) missing[`text_edits.${index}.note`] = NOTE_MESSAGES.dismiss;
        decision = { id: edit.id, action: "dismiss", note, submitted_at: edit.submitted_at };
      }
      batch.text_edits.push(decision);
      items.text.push({
        editId: edit.id,
        name: business.name,
        action: draft.action,
        polished: draft.action === "publish" && draft.value.trim() !== edit.owner_value.trim(),
      });
    }
  }
  return { batch, fields, missing, items };
}

export function decisionCount(planned: PlannedBatch): number {
  return planned.batch.listings.length + planned.batch.photos.length + planned.batch.text_edits.length;
}
