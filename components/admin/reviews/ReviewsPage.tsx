"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { notifyAdminCountsChanged } from "@/lib/admin/needsAttention";
import {
  cardsOfType,
  getReviewQueue,
  REVIEW_TYPE_LABELS,
  REVIEW_TYPES,
  submitReviewBatch,
  withoutReviewed,
  type ReviewBatchOutcome,
  type ReviewCard,
  type ReviewQueue,
  type ReviewType,
} from "@/lib/admin/reviews";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit, type FieldSpec } from "@/lib/useFormSubmit";
import PhotoReviewCard, { type DecisionDraft } from "../PhotoReviewCard";
import { placementConflicts } from "../PhotoReviewQueue";
import TimeAgo from "../TimeAgo";
import { decisionCount, fieldIds, NO_DRAFTS, planBatch, type Drafts, type ListingDraft, type PlannedBatch, type TextDraft } from "./drafts";
import ListingDecision from "./ListingDecision";
import TextEditReview, { newTextDraft } from "./TextEditReview";

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function without<T>(record: Record<number, T>, key: number): Record<number, T> {
  const next = { ...record };
  delete next[key];
  return next;
}

function keep<T>(record: Record<number, T>, drop: ReadonlySet<number>): Record<number, T> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !drop.has(Number(key))));
}

const EMPTY_MESSAGES: Record<ReviewType, string> = {
  all: "All caught up: nothing is waiting for review.",
  listings: "No new listings are waiting for review.",
  photos: "No photos are waiting for review.",
  text: "No suggested edits are waiting for review.",
};

interface Summary {
  lines: string[];
  failed: number;
  emailed: string[];
  notEmailed: string[];
}

/** What was saved, in a sentence per kind, and who was emailed. */
export function summarizeOutcome(planned: PlannedBatch, outcome: ReviewBatchOutcome, cards: readonly ReviewCard[]): Summary {
  const okListings = new Set(outcome.listings.filter((r) => r.ok).map((r) => r.key));
  const okPhotos = new Set(outcome.photos.filter((r) => r.ok).map((r) => r.photo_id));
  const okText = new Set(outcome.text_edits.filter((r) => r.ok).map((r) => r.key));
  const lines: string[] = [];

  const listings = planned.items.listings.filter((item) => okListings.has(item.businessId));
  const approved = listings.filter((item) => item.decision === "approve").length;
  const sentBack = listings.length - approved;
  if (listings.length > 0) {
    lines.push(
      [approved ? `${plural(approved, "listing", "listings")} approved` : null, sentBack ? `${plural(sentBack, "listing", "listings")} sent back for changes` : null]
        .filter(Boolean)
        .join(", ")
    );
  }
  const photos = planned.items.photos.filter((item) => okPhotos.has(item.photoId));
  if (photos.length > 0) {
    const yes = photos.filter((item) => item.decision === "approve").length;
    lines.push(`${plural(photos.length, "photo", "photos")}: ${yes} approved, ${photos.length - yes} declined`);
  }
  const text = planned.items.text.filter((item) => okText.has(item.editId));
  if (text.length > 0) {
    const published = text.filter((item) => item.action === "publish");
    const polished = published.filter((item) => item.polished).length;
    lines.push(
      `${plural(text.length, "edit", "edits")}: ${published.length} published${polished ? ` (${polished} polished)` : ""}, ${text.length - published.length} dismissed`
    );
  }

  const names = new Map(cards.map((card) => [card.business.id, card.business.name]));
  const name = (id: number) => names.get(id) ?? `business #${id}`;
  return {
    lines,
    failed: decisionCount(planned) - listings.length - photos.length - text.length,
    emailed: [...new Set(outcome.emails.filter((e) => e.sent).map((e) => name(e.business_id)))],
    notEmailed: outcome.emails.filter((e) => !e.sent).map((e) => `${name(e.business_id)}${e.error ? ` (${e.error})` : ""}`),
  };
}

const chip = (on: boolean) =>
  `rounded-full border px-4 py-[6px] font-body text-[13px] transition-colors cursor-pointer ${
    on ? "border-[#2c4a34] bg-[#2c4a34] text-white" : "border-[#dbe0d9] bg-white text-[#423926] hover:border-[#b7a78c]"
  }`;

/**
 * /admin/reviews (PLAN §14): new listings, photos and suggested text edits, one card per
 * business, oldest waiting first. Decisions are made in the browser and saved together;
 * each person then gets one email about everything decided for them.
 */
export default function ReviewsPage({ initialType = "all" }: { initialType?: ReviewType }) {
  const router = useRouter();
  const token = useToken();
  const { data: queue, loading, error, setData, refetch } = useApiResource<ReviewQueue>(getReviewQueue);
  const [type, setType] = useState<ReviewType>(initialType);
  const [drafts, setDrafts] = useState<Drafts>(NO_DRAFTS);
  const [failures, setFailures] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<Summary | null>(null);
  const summaryHeading = useRef<HTMLHeadingElement>(null);

  const cards = useMemo(() => queue?.cards ?? [], [queue]);
  const shown = useMemo(() => cardsOfType(cards, type), [cards, type]);
  const planned = useMemo(() => planBatch(cards, drafts), [cards, drafts]);
  const fieldSpecs = useMemo(() => {
    const specs: Record<string, FieldSpec> = {};
    for (const field of planned.fields) specs[field.name] = { label: field.label, id: field.id };
    return specs;
  }, [planned]);
  const form = useFormSubmit({ fields: fieldSpecs });
  const allPhotos = useMemo(() => cards.flatMap((card) => card.photos), [cards]);
  const conflicts = useMemo(() => placementConflicts(allPhotos, drafts.photos), [allPhotos, drafts.photos]);
  const decided = decisionCount(planned);

  useEffect(() => {
    if (summary) summaryHeading.current?.focus();
  }, [summary]);

  function chooseType(next: ReviewType) {
    setType(next);
    router.replace(next === "all" ? "/admin/reviews" : `/admin/reviews?type=${next}`, { scroll: false });
  }

  function update(change: (prev: Drafts) => Drafts, failureKey: string) {
    // Errors are keyed by position in the batch, which any change can shift.
    form.clearErrors();
    setFailures((prev) => {
      const next = { ...prev };
      delete next[failureKey];
      return next;
    });
    setDrafts(change);
  }

  const setListing = (businessId: number, draft: ListingDraft | null) =>
    update((prev) => ({ ...prev, listings: draft ? { ...prev.listings, [businessId]: draft } : without(prev.listings, businessId) }), `listing:${businessId}`);
  const setPhoto = (photoId: number, draft: DecisionDraft | null) =>
    update((prev) => ({ ...prev, photos: draft ? { ...prev.photos, [photoId]: draft } : without(prev.photos, photoId) }), `photo:${photoId}`);
  const setText = (editId: number, draft: TextDraft) => update((prev) => ({ ...prev, text: { ...prev.text, [editId]: draft } }), `text:${editId}`);

  /** The form hook's props for one field, by the API's name for it, or just its id. */
  function fieldFor(name: string | undefined, id: string) {
    return name ? form.field(name) : { id };
  }
  const nameOf = (id: string) => planned.fields.find((field) => field.id === id)?.name;

  async function handleSubmit() {
    setSummary(null);
    const batchPlan = planned;
    const result = await form.run(async () => {
      if (Object.keys(batchPlan.missing).length > 0) {
        // Show every card, so each box that needs writing is on screen.
        setType("all");
        throw ApiError.validation(batchPlan.missing, "Some decisions need a note or text before they can be saved.");
      }
      if (!token) throw new ApiError(401, "Your session has ended. Log in again.");
      return submitReviewBatch(token, batchPlan.batch);
    });
    if (!result.ok || !queue) return;

    const outcome = result.value;
    // Anything the response doesn't mention was part of a request that succeeded.
    const failedListings = new Map(outcome.listings.filter((r) => !r.ok).map((r) => [r.key, r.error ?? ""]));
    const failedPhotos = new Map(outcome.photos.filter((r) => !r.ok).map((r) => [r.photo_id, r.error ?? ""]));
    const failedText = new Map(outcome.text_edits.filter((r) => !r.ok).map((r) => [r.key, r.error ?? ""]));
    const saved = {
      listings: new Set(batchPlan.batch.listings.map((d) => d.business_id).filter((id) => !failedListings.has(id))),
      photos: new Set(batchPlan.batch.photos.map((d) => d.photo_id).filter((id) => !failedPhotos.has(id))),
      text_edits: new Set(batchPlan.batch.text_edits.map((d) => d.id).filter((id) => !failedText.has(id))),
    };
    const complete: ReviewBatchOutcome = {
      ...outcome,
      listings: batchPlan.batch.listings.map((d) => ({ key: d.business_id, ok: saved.listings.has(d.business_id), error: failedListings.get(d.business_id) ?? null })),
      photos: batchPlan.batch.photos.map((d) => ({ photo_id: d.photo_id, ok: saved.photos.has(d.photo_id), error: failedPhotos.get(d.photo_id) ?? null })),
      text_edits: batchPlan.batch.text_edits.map((d) => ({ key: d.id, ok: saved.text_edits.has(d.id), error: failedText.get(d.id) ?? null })),
    };

    setSummary(summarizeOutcome(batchPlan, complete, cards));
    setFailures({
      ...Object.fromEntries([...failedListings].map(([id, why]) => [`listing:${id}`, why || "Not saved. Try again."])),
      ...Object.fromEntries([...failedPhotos].map(([id, why]) => [`photo:${id}`, why || "Not saved. Try again."])),
      ...Object.fromEntries([...failedText].map(([id, why]) => [`text:${id}`, why || "Not saved. Try again."])),
    });
    setDrafts((prev) => ({ listings: keep(prev.listings, saved.listings), photos: keep(prev.photos, saved.photos), text: keep(prev.text, saved.text_edits) }));
    setData(withoutReviewed(queue, saved));
    if (saved.listings.size + saved.photos.size + saved.text_edits.size > 0) notifyAdminCountsChanged();
  }

  function renderCard(card: ReviewCard) {
    const { business } = card;
    const headingId = `review-card-${business.id}`;
    return (
      <section key={business.id} aria-labelledby={headingId} className="flex flex-col gap-4 rounded-[16px] border border-[#dbe0d9] bg-[#fffdf8] p-4 md:p-5">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h3 id={headingId} className="font-display text-[18px] font-bold text-[#423926]">
            <Link href={`/admin/businesses/${business.id}`} className="hover:underline">
              {business.name}
            </Link>
          </h3>
          <span className="font-body text-[12px] text-[#596155]">
            {business.status === "approved" ? "Live" : business.status === "pending" ? "Not live yet" : business.status} · waiting since{" "}
            <TimeAgo iso={card.waiting_since} fallback="unknown" />
          </span>
        </div>

        {card.listing && (
          <div className="flex flex-col gap-2">
            <h4 className="font-display text-[13px] font-bold uppercase tracking-wide text-[#596155]">New listing</h4>
            <ListingDecision
              business={business}
              listing={card.listing}
              draft={drafts.listings[business.id] ?? null}
              onChange={(draft) => setListing(business.id, draft)}
              noteField={fieldFor(nameOf(fieldIds.listingNote(business.id)), fieldIds.listingNote(business.id))}
              failure={failures[`listing:${business.id}`] ?? null}
              disabled={form.submitting}
            />
          </div>
        )}

        {card.photos.length > 0 && (
          <div className="flex flex-col gap-2">
            <h4 className="font-display text-[13px] font-bold uppercase tracking-wide text-[#596155]">
              Photos ({card.photos.length})
            </h4>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {card.photos.map((photo) => {
                const draft = drafts.photos[photo.id] ?? null;
                const id = fieldIds.photoNote(photo.id);
                return (
                  <PhotoReviewCard
                    key={photo.id}
                    photo={photo}
                    draft={draft}
                    onChange={(next) => setPhoto(photo.id, next)}
                    noteField={draft?.decision === "reject" ? fieldFor(nameOf(id), id) : { id }}
                    warning={conflicts.get(photo.id) ?? null}
                    failure={failures[`photo:${photo.id}`] ?? null}
                    disabled={form.submitting}
                  />
                );
              })}
            </ul>
          </div>
        )}

        {card.text_edits.length > 0 && (
          <div className="flex flex-col gap-2">
            <h4 className="font-display text-[13px] font-bold uppercase tracking-wide text-[#596155]">
              Suggested edits ({card.text_edits.length})
            </h4>
            <ul className="flex flex-col gap-4">
              {card.text_edits.map((edit) => (
                <TextEditReview
                  key={edit.id}
                  edit={edit}
                  draft={drafts.text[edit.id] ?? newTextDraft(edit)}
                  onChange={(next) => setText(edit.id, next)}
                  valueField={fieldFor(nameOf(fieldIds.textValue(edit.id)), fieldIds.textValue(edit.id))}
                  noteField={fieldFor(nameOf(fieldIds.textNote(edit.id)), fieldIds.textNote(edit.id))}
                  failure={failures[`text:${edit.id}`] ?? null}
                  disabled={form.submitting}
                />
              ))}
            </ul>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-[24px] font-bold text-[#423926]">Reviews</h2>
        <p className="font-body text-[14px] text-[#596155]">
          New listings, owners&apos; photos and suggested edits to live listings, oldest first. Decisions are saved
          together when you submit, and each owner gets one email about everything decided for them.
        </p>
      </div>

      {queue && (
        <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
          {REVIEW_TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={type === t} onClick={() => chooseType(t)} className={chip(type === t)}>
              {REVIEW_TYPE_LABELS[t]} ({queue.counts[t]})
            </button>
          ))}
        </div>
      )}

      {summary && (
        <div role="status" className="flex flex-col gap-1 rounded-[12px] border border-[#9ca889] bg-[#f0f5ee] p-4 font-body text-[13px] text-[#253022]">
          <h3 ref={summaryHeading} tabIndex={-1} className="font-display text-[15px] font-bold outline-none">
            {summary.lines.length > 0 ? "Saved." : "Nothing was saved."}
          </h3>
          {summary.lines.map((line) => (
            <p key={line}>{line}.</p>
          ))}
          {summary.emailed.length > 0 && <p>Emailed the owners of {summary.emailed.join(", ")}.</p>}
          {summary.notEmailed.length > 0 && <p className="text-amber-800">Couldn&apos;t email about {summary.notEmailed.join(", ")}.</p>}
          {summary.failed > 0 && (
            <p className="text-red-700">
              {plural(summary.failed, "decision wasn't", "decisions weren't")} saved. They&apos;re still below, with the reason.
            </p>
          )}
        </div>
      )}

      {loading && !queue && <p className="font-body text-[14px] text-[#596155]">Loading reviews…</p>}
      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 font-body text-[14px] text-red-700">
          <span>{error}</span>
          <button type="button" onClick={refetch} className="underline cursor-pointer">
            Try again
          </button>
        </div>
      )}

      {queue &&
        (shown.length === 0 ? (
          <p className="rounded-[16px] border border-[#dbe0d9] bg-white p-8 text-center font-body text-[14px] text-[#596155]">
            {EMPTY_MESSAGES[type]}
          </p>
        ) : (
          shown.map(renderCard)
        ))}

      {queue && cards.length > 0 && (
        <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-[12px] border border-[#dbe0d9] bg-white p-4 shadow-lg">
          <ErrorSummary {...form.summary} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-body text-[13px] text-[#596155]">
              {plural(decided, "decision", "decisions")} made. Nothing is saved or emailed until you submit.
            </p>
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={decided === 0 || form.submitting}
              className="rounded-[8px] bg-[#2c4a34] px-6 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            >
              {form.submitting ? "Saving…" : `Submit ${plural(decided, "decision", "decisions")}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
