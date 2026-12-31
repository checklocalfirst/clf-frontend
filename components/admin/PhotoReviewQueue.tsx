"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { notifyAdminCountsChanged } from "@/lib/admin/needsAttention";
import { submitPhotoReview, type QueuedPhoto, type ReviewOutcome } from "@/lib/admin/photos";
import { isSingleSpot, spotKey, spotLabel } from "@/lib/photos/model";
import { useFormSubmit, type FieldSpec } from "@/lib/useFormSubmit";
import PremiumMark from "@/components/admin/PremiumMark";
import PhotoReviewCard, { draftToDecision, type DecisionDraft } from "./PhotoReviewCard";

export const NOTE_REQUIRED = "Write a note so the owner knows what to change.";

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function noteFieldName(index: number) {
  return `decisions.${index}.note`; // the API's own key for this field, so its errors land here too
}

function noteFieldId(photoId: number) {
  return `review-note-${photoId}`;
}

function without<T>(record: Record<number, T>, key: number): Record<number, T> {
  const next = { ...record };
  delete next[key];
  return next;
}

/**
 * Warnings for two photos of one business both set for one spot (main photo, portrait, a
 * milestone). Only one can go there, so such decisions are never sent together: the Reviews
 * page keeps the second one waiting with this warning, and the API refuses the pair.
 */
export function placementConflicts(photos: readonly QueuedPhoto[], drafts: Record<number, DecisionDraft>): Map<number, string> {
  const claims = new Map<string, number[]>();
  for (const photo of photos) {
    const draft = drafts[photo.id];
    if (draft?.decision !== "approve" || !isSingleSpot(draft.spot)) continue;
    const key = `${photo.business.id}:${spotKey(draft.spot)}`;
    claims.set(key, [...(claims.get(key) ?? []), photo.id]);
  }
  const warnings = new Map<number, string>();
  for (const ids of claims.values()) {
    if (ids.length < 2) continue;
    const label = spotLabel(drafts[ids[0]].spot).toLowerCase();
    for (const id of ids) {
      warnings.set(id, `Another photo of this business is also set as the ${label}. Only one photo can be the ${label}: choose another location for one of them.`);
    }
  }
  return warnings;
}

interface Summary {
  approved: number;
  declined: number;
  failed: number;
  emailed: string[];
  notEmailed: string[];
  /** The API didn't say which owners it emailed. */
  emailsUnknown: boolean;
}

function summarize(batch: QueuedPhoto[], drafts: Record<number, DecisionDraft>, outcome: ReviewOutcome, okIds: Set<number>): Summary {
  const names = new Map(batch.map((p) => [p.business.id, p.business.name]));
  const saved = batch.filter((p) => okIds.has(p.id));
  return {
    approved: saved.filter((p) => drafts[p.id].decision === "approve").length,
    declined: saved.filter((p) => drafts[p.id].decision === "reject").length,
    failed: batch.length - saved.length,
    emailed: outcome.emails.filter((e) => e.sent).map((e) => names.get(e.business_id) ?? `business #${e.business_id}`),
    notEmailed: outcome.emails
      .filter((e) => !e.sent)
      .map((e) => `${names.get(e.business_id) ?? `business #${e.business_id}`}${e.error ? ` (${e.error})` : ""}`),
    emailsUnknown: outcome.emails.length === 0,
  };
}

/**
 * The review queue's working area: decide on each photo (approve with a placement, or
 * decline with a note), then submit every decision in one request. The API emails each
 * owner once with all of their decisions, which is why this is a batch and not a button
 * per photo. Used by /admin/photos (all businesses) and a business's own Photos tab.
 */
export default function PhotoReviewQueue({
  photos,
  onReviewed,
  showBusiness = true,
  emptyMessage = "No photos are waiting for review.",
}: {
  photos: QueuedPhoto[];
  /** Ids whose decisions were saved, so the caller can drop them from its list. */
  onReviewed: (photoIds: number[]) => void;
  /** Group by business with its name (the all-businesses queue). */
  showBusiness?: boolean;
  emptyMessage?: string;
}) {
  const token = useToken();
  const [drafts, setDrafts] = useState<Record<number, DecisionDraft>>({});
  const [failures, setFailures] = useState<Record<number, string>>({});
  const [summary, setSummary] = useState<Summary | null>(null);
  const summaryHeading = useRef<HTMLHeadingElement>(null);

  const decided = useMemo(() => photos.filter((p) => drafts[p.id]), [photos, drafts]);
  const fieldSpecs = useMemo(() => {
    const specs: Record<string, FieldSpec> = {};
    decided.forEach((photo, i) => {
      specs[noteFieldName(i)] = { label: `Note for the ${photo.business.name} photo`, id: noteFieldId(photo.id) };
    });
    return specs;
  }, [decided]);
  const form = useFormSubmit({ fields: fieldSpecs });
  const conflicts = useMemo(() => placementConflicts(photos, drafts), [photos, drafts]);

  useEffect(() => {
    if (summary) summaryHeading.current?.focus();
  }, [summary]);

  function setDraft(photoId: number, draft: DecisionDraft | null) {
    // Errors are keyed by position in the batch, which this change can shift.
    form.clearErrors();
    setFailures((prev) => without(prev, photoId));
    setDrafts((prev) => (draft ? { ...prev, [photoId]: draft } : without(prev, photoId)));
  }

  async function handleSubmit() {
    setSummary(null);
    const batch = decided;
    const result = await form.run(async () => {
      const missing: Record<string, string> = {};
      batch.forEach((photo, i) => {
        const draft = drafts[photo.id];
        if (draft.decision === "reject" && !draft.note.trim()) missing[noteFieldName(i)] = NOTE_REQUIRED;
      });
      if (Object.keys(missing).length > 0) {
        throw ApiError.validation(missing, "Each declined photo needs a note for the owner.");
      }
      if (!token) throw new ApiError(401, "Your session has ended. Log in again.");
      return submitPhotoReview(token, batch.map((photo) => draftToDecision(photo.id, drafts[photo.id])));
    });
    if (!result.ok) return;

    const outcome = result.value;
    const byId = new Map(outcome.results.map((r) => [r.photo_id, r]));
    // A photo the response doesn't mention was part of a request that succeeded.
    const okIds = new Set(batch.filter((p) => byId.get(p.id)?.ok ?? true).map((p) => p.id));
    const failed: Record<number, string> = {};
    for (const r of outcome.results) if (!r.ok) failed[r.photo_id] = r.error ?? "Not saved. Try again.";

    setSummary(summarize(batch, drafts, outcome, okIds));
    setFailures(failed);
    setDrafts((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !okIds.has(Number(id)))));
    if (okIds.size > 0) {
      onReviewed([...okIds]);
      notifyAdminCountsChanged();
    }
  }

  const groups = useMemo(() => {
    const map = new Map<number, { business: QueuedPhoto["business"]; photos: QueuedPhoto[] }>();
    for (const photo of photos) {
      const group = map.get(photo.business.id) ?? { business: photo.business, photos: [] };
      group.photos.push(photo);
      map.set(photo.business.id, group);
    }
    return [...map.values()];
  }, [photos]);

  function renderCards(list: QueuedPhoto[]) {
    return (
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((photo) => {
          const index = decided.indexOf(photo);
          const draft = drafts[photo.id] ?? null;
          const field =
            draft?.decision === "reject" ? form.field(noteFieldName(index)) : { id: noteFieldId(photo.id) };
          return (
            <PhotoReviewCard
              key={photo.id}
              photo={photo}
              draft={draft}
              onChange={(next) => setDraft(photo.id, next)}
              noteField={field}
              warning={conflicts.get(photo.id) ?? null}
              failure={failures[photo.id] ?? null}
              disabled={form.submitting}
            />
          );
        })}
      </ul>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {summary && (
        <div role="status" className="flex flex-col gap-1 rounded-[12px] border border-[#9ca889] bg-[#f0f5ee] p-4 font-body text-[13px] text-[#253022]">
          <h3 ref={summaryHeading} tabIndex={-1} className="font-display text-[15px] font-bold outline-none">
            Saved: {summary.approved} approved, {summary.declined} declined.
          </h3>
          {summary.emailed.length > 0 && <p>Emailed the owner of {summary.emailed.join(", ")}.</p>}
          {summary.notEmailed.length > 0 && (
            <p className="text-amber-800">Couldn&apos;t email the owner of {summary.notEmailed.join(", ")}.</p>
          )}
          {summary.emailsUnknown && summary.approved + summary.declined > 0 && (
            <p>Each owner gets one email listing your decisions.</p>
          )}
          {summary.failed > 0 && (
            <p className="text-red-700">
              {plural(summary.failed, "decision wasn't", "decisions weren't")} saved. They&apos;re still below, with the reason.
            </p>
          )}
        </div>
      )}

      {photos.length === 0 ? (
        <p className="rounded-[16px] border border-[#dbe0d9] bg-white p-8 text-center font-body text-[14px] text-[#596155]">
          {emptyMessage}
        </p>
      ) : showBusiness ? (
        groups.map(({ business, photos: list }) => (
          <section key={business.id} aria-labelledby={`review-business-${business.id}`} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h3 id={`review-business-${business.id}`} className="font-display text-[18px] font-bold text-[#423926]">
                {business.name} ({list.length})
                <PremiumMark id={business.id} />
              </h3>
              <Link
                href={`/admin/businesses/${business.id}/photos`}
                className="font-body text-[13px] text-[#2c4a34] underline hover:text-[#253022]"
              >
                All photos for {business.name}
              </Link>
            </div>
            {renderCards(list)}
          </section>
        ))
      ) : (
        renderCards(photos)
      )}

      {photos.length > 0 && (
        <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-[12px] border border-[#dbe0d9] bg-white p-4 shadow-lg">
          <ErrorSummary {...form.summary} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-body text-[13px] text-[#596155]">
              {decided.length} of {plural(photos.length, "photo", "photos")} decided. Nothing is saved or emailed until you submit.
            </p>
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={decided.length === 0 || form.submitting}
              className="rounded-[8px] bg-[#2c4a34] px-6 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            >
              {form.submitting ? "Saving…" : `Submit ${plural(decided.length, "decision", "decisions")}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
