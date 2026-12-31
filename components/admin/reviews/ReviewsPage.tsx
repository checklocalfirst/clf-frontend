"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { notifyAdminCountsChanged } from "@/lib/admin/needsAttention";
import {
  cardsOfType,
  changedElsewhere,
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
import { spotLabel } from "@/lib/photos/model";
import { useApiResource } from "@/lib/useApiResource";
import { useFormDraft } from "@/lib/useFormDraft";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { prefersReducedMotion } from "@/lib/useMediaQuery";
import PhotoReviewCard, { type DecisionDraft } from "../PhotoReviewCard";
import { placementConflicts } from "../PhotoReviewQueue";
import TimeAgo from "../TimeAgo";
import PremiumMark from "@/components/admin/PremiumMark";
import { confirmButton, saveButton } from "./buttons";
import {
  changedSinceDecided,
  fieldIds,
  incompleteReason,
  isItemKey,
  itemKey,
  NO_DRAFTS,
  planBatch,
  readyGroups,
  savedListingDrafts,
  savedPhotoDrafts,
  savedTextDrafts,
  waitingCards,
  waitingCounts,
  withoutDrafts,
  type Drafts,
  type ItemKey,
  type ListingDraft,
  type PlannedBatch,
  type TextDraft,
} from "./drafts";
import ListingDecision from "./ListingDecision";
import ReadyList, { saveButtonText } from "./ReadyList";
import TextEditReview, { newTextDraft } from "./TextEditReview";

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function withoutKey<T>(record: Partial<Record<ItemKey, T>>, key: ItemKey): Partial<Record<ItemKey, T>> {
  const next = { ...record };
  delete next[key];
  return next;
}

const EMPTY_MESSAGES: Record<ReviewType, string> = {
  all: "Nothing is waiting for a decision.",
  listings: "No new listings are waiting for a decision.",
  photos: "No photos are waiting for a decision.",
  text: "No suggested edits are waiting for a decision.",
};

/** How long an item takes to leave the Waiting list (no animation with reduced motion). */
const EXIT_MS = 220;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Drafts from sessionStorage, keeping only well-formed drafts of the three kinds the page knows. */
function readSavedDrafts(value: unknown): Drafts {
  if (!isRecord(value)) return NO_DRAFTS;
  return { listings: savedListingDrafts(value.listings), photos: savedPhotoDrafts(value.photos), text: savedTextDrafts(value.text) };
}

/** What a saved "no" was called, by kind of item. */
const NOT_APPROVED_AS: Record<string, string> = { listing: "sent back", photo: "declined", text: "dismissed" };

/**
 * "Saved. 3 approved, 1 sent back, 1 declined. Emailed 2 owners.", told honestly when
 * something failed. Approved covers listings and photos approved and edits published.
 */
export function outcomeMessages(planned: PlannedBatch, saved: ReadonlySet<ItemKey>, outcome: ReviewBatchOutcome, cards: readonly ReviewCard[]): string[] {
  const savedKeys = planned.keys.filter((key) => saved.has(key));
  const approved = savedKeys.filter((key) => planned.approved.get(key)).length;
  const notApproved = (kind: string) => savedKeys.filter((key) => key.startsWith(`${kind}:`) && !planned.approved.get(key)).length;
  const names = new Map(cards.map((card) => [card.business.id, card.business.name]));
  const name = (id: number) => names.get(id) ?? `business #${id}`;
  const sent = outcome.emails.filter((email) => email.sent).length;
  const unsent = outcome.emails.filter((email) => !email.sent);

  const parts = [
    approved > 0 ? `${approved} approved` : null,
    ...Object.entries(NOT_APPROVED_AS).map(([kind, words]) => (notApproved(kind) > 0 ? `${notApproved(kind)} ${words}` : null)),
  ].filter((part): part is string => part !== null);
  const lines = [parts.length > 0 ? `Saved. ${parts.join(", ")}.` : "Nothing was saved."];
  if (sent > 0) lines.push(`Emailed ${plural(sent, "owner", "owners")}.`);
  if (unsent.length > 0) {
    lines.push(`Couldn't email about ${unsent.map((email) => `${name(email.business_id)}${email.error ? ` (${email.error})` : ""}`).join(", ")}.`);
  }
  return lines;
}

/** The status line for decisions a save refused that are still in Ready with their reason. */
export function unsavedLine(count: number): string {
  return `${plural(count, "decision wasn't", "decisions weren't")} saved. ${count === 1 ? "It's" : "They're"} back in Ready to send, with the reason.`;
}

const chip = (on: boolean) =>
  `rounded-full border px-4 py-[6px] font-body text-[13px] transition-colors cursor-pointer ${
    on ? "border-[#2c4a34] bg-[#2c4a34] text-white" : "border-[#dbe0d9] bg-white text-[#423926] hover:border-[#b7a78c]"
  }`;

/**
 * The listings board's Approve tab (was /admin/reviews, PLAN §14): new listings, photos and suggested text edits, one card per
 * business, oldest waiting first. A decided item leaves its card for "Ready to send" at
 * the top; one Save sends them all, and each owner gets one email.
 */
export default function ReviewsPage({ initialType = "all" }: { initialType?: ReviewType }) {
  const router = useRouter();
  const token = useToken();
  const { data: queue, loading, error, setData, refetch } = useApiResource<ReviewQueue>(getReviewQueue);
  const [type, setType] = useState<ReviewType>(initialType);
  const [drafts, setDrafts] = useState<Drafts>(NO_DRAFTS);
  const [ready, setReady] = useState<ItemKey[]>([]);
  const [leaving, setLeaving] = useState<ItemKey[]>([]);
  const [itemErrors, setItemErrors] = useState<Partial<Record<ItemKey, string>>>({});
  const [failures, setFailures] = useState<Partial<Record<ItemKey, string>>>({});
  // Refused because they changed elsewhere (the owner edited, another tab decided): reload, don't resend.
  const [needReload, setNeedReload] = useState<ItemKey[]>([]);
  // What the last save said, and the decisions it refused. Those are counted again on each
  // render, so a Reload or Change that clears their reasons also clears the line.
  const [status, setStatus] = useState<{ lines: string[]; unsaved: ItemKey[] } | null>(null);
  const statusHeading = useRef<HTMLParagraphElement>(null);
  const form = useFormSubmit();

  // Drafts and the Ready list survive a reload (this tab only).
  const persisted = useMemo(() => ({ drafts, ready }), [drafts, ready]);
  useFormDraft("admin-reviews", persisted, (saved) => {
    const restored = saved.drafts ? readSavedDrafts(saved.drafts) : NO_DRAFTS;
    if (saved.drafts) setDrafts(restored);
    // Only complete decisions are Ready; one whose draft was dropped waits again.
    if (Array.isArray(saved.ready)) setReady(saved.ready.filter(isItemKey).filter((key) => incompleteReason(key, restored) === null));
  });

  const cards = useMemo(() => queue?.cards ?? [], [queue]);
  // Decided on a version the queue no longer shows (after a reload): they wait again, with a notice.
  const changedSince = useMemo(() => changedSinceDecided(cards, drafts), [cards, drafts]);
  const readySet = useMemo(() => new Set(ready.filter((key) => !changedSince.has(key))), [ready, changedSince]);
  const waiting = useMemo(() => waitingCards(cards, readySet), [cards, readySet]);
  const counts = useMemo(() => waitingCounts(waiting), [waiting]);
  const shown = useMemo(() => cardsOfType(waiting, type), [waiting, type]);
  const planned = useMemo(() => planBatch(cards, drafts, readySet), [cards, drafts, readySet]);
  const groups = useMemo(() => readyGroups(cards, drafts, readySet), [cards, drafts, readySet]);
  const allPhotos = useMemo(() => cards.flatMap((card) => card.photos), [cards]);
  const conflicts = useMemo(() => placementConflicts(allPhotos, drafts.photos), [allPhotos, drafts.photos]);
  const readyCount = planned.keys.length;
  const stillUnsaved = status ? status.unsaved.filter((key) => failures[key] && readySet.has(key)).length : 0;
  const statusLines = status ? [...status.lines, ...(stillUnsaved > 0 ? [unsavedLine(stillUnsaved)] : [])] : null;

  useEffect(() => {
    if (status) statusHeading.current?.focus();
  }, [status]);

  // Decisions in Ready aren't saved yet: warn before leaving the page.
  useEffect(() => {
    if (readyCount === 0) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [readyCount]);

  function chooseType(next: ReviewType) {
    setType(next);
    // Keep the page's other parameters (the listings board's ?tab=approve).
    const params = new URLSearchParams(window.location.search);
    if (next === "all") params.delete("type");
    else params.set("type", next);
    const query = params.toString();
    router.replace(query ? `${window.location.pathname}?${query}` : window.location.pathname, { scroll: false });
  }

  /** A change that isn't a finished decision: typing a note, choosing Decline. */
  function updateDraft(key: ItemKey, change: (prev: Drafts) => Drafts) {
    setItemErrors((prev) => withoutKey(prev, key));
    // One the owner changed since is still on the Ready list, only hidden from it: being
    // decided again, it mustn't slip back in before it's confirmed.
    setReady((prev) => prev.filter((k) => k !== key));
    setDrafts(change);
  }

  const moveToReady = useCallback((key: ItemKey) => {
    setReady((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setLeaving((prev) => prev.filter((k) => k !== key));
  }, []);

  /**
   * A finished decision: to Ready (after a short exit), or its error next to the field. A
   * photo set for a spot another photo of its business is already going to stays waiting,
   * with the card's warning, until one of them changes.
   */
  function commit(key: ItemKey, next: Drafts, fieldId: string) {
    setDrafts(next);
    const reason = incompleteReason(key, next);
    const [kind, id] = key.split(":");
    const conflict = kind === "photo" ? placementConflicts(allPhotos, next.photos).get(Number(id)) : undefined;
    if (reason || conflict) {
      setItemErrors((prev) => ({ ...prev, [key]: reason ?? conflict! }));
      setTimeout(() => document.getElementById(conflict && !reason ? `placement-${id}` : fieldId)?.focus(), 0);
      return;
    }
    setItemErrors((prev) => withoutKey(prev, key));
    setStatus(null);
    if (prefersReducedMotion()) {
      moveToReady(key);
    } else {
      setLeaving((prev) => [...prev, key]);
      setTimeout(() => moveToReady(key), EXIT_MS);
    }
  }

  /** "Change": back to the Waiting list with the draft as it was. */
  function change(key: ItemKey) {
    setReady((prev) => prev.filter((k) => k !== key));
    setFailures((prev) => withoutKey(prev, key));
    setNeedReload((prev) => prev.filter((k) => k !== key));
    setType("all");
    // Focusing the item scrolls it into view.
    setTimeout(() => document.getElementById(`review-item-${key}`)?.focus(), 0);
  }

  /**
   * Reads the queue again, keeping every draft. Items decided elsewhere drop out; items the
   * owner changed come back to Waiting with a notice (changedSinceDecided).
   */
  // Only Reload reads the queue again while one is on screen (refetch keeps the data).
  const reloading = loading && queue !== null;

  function reloadQueue() {
    setFailures((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => !needReload.includes(key as ItemKey))));
    setNeedReload([]);
    refetch();
  }

  async function save() {
    setStatus(null);
    const batchPlan = planned;
    if (batchPlan.keys.length === 0 || !queue) return;
    // Never send two photos for one spot (e.g. both restored to Ready after a reload): say which, send nothing.
    const sending = new Set(batchPlan.keys);
    const sentPhotos = Object.fromEntries(Object.entries(drafts.photos).filter(([id]) => sending.has(itemKey.photo(Number(id)))));
    const clashes = placementConflicts(allPhotos, sentPhotos);
    if (clashes.size > 0) {
      setFailures(Object.fromEntries([...clashes].map(([id, why]) => [itemKey.photo(id), why])));
      setStatus({ lines: ["Nothing was saved.", "Two photos of one business are set for the same location. Use Change on one of them, then save."], unsaved: [] });
      return;
    }
    const result = await form.run(async () => {
      if (!token) throw new ApiError(401, "Your session has ended. Log in again.");
      try {
        return await submitReviewBatch(token, batchPlan.batch);
      } catch (err) {
        // The API names fields by their place in the batch; show each next to its item.
        if (err instanceof ApiError && err.fields) {
          const byName = new Map(batchPlan.fields.map((field) => [field.name, field.key]));
          const placed: Partial<Record<ItemKey, string>> = {};
          for (const [name, message] of Object.entries(err.fields)) {
            const key = byName.get(name);
            if (key) placed[key] = message;
          }
          setFailures(placed);
        }
        throw err;
      }
    });
    if (!result.ok) return;

    const outcome = result.value;
    // Anything the response doesn't mention was part of a request that succeeded.
    const refused = [
      ...outcome.listings.filter((r) => !r.ok).map((r) => ({ key: itemKey.listing(r.key), error: r.error, code: r.code })),
      ...outcome.photos.filter((r) => !r.ok).map((r) => ({ key: itemKey.photo(r.photo_id), error: r.error, code: r.code })),
      ...outcome.text_edits.filter((r) => !r.ok).map((r) => ({ key: itemKey.text(r.key), error: r.error, code: r.code })),
    ];
    const failed = new Map<ItemKey, string>(refused.map((r) => [r.key, r.error || "Not saved. Try again."]));
    const saved = new Set(batchPlan.keys.filter((key) => !failed.has(key)));
    const ids = (kind: string) => new Set([...saved].filter((key) => key.startsWith(`${kind}:`)).map((key) => Number(key.split(":")[1])));

    setStatus({ lines: outcomeMessages(batchPlan, saved, outcome, cards), unsaved: [...failed.keys()] });
    setFailures(Object.fromEntries(failed));
    setNeedReload(refused.filter((r) => changedElsewhere(r.code)).map((r) => r.key));
    setReady((prev) => prev.filter((key) => !saved.has(key)));
    setDrafts((prev) => withoutDrafts(prev, saved));
    setData(withoutReviewed(queue, { listings: ids("listing"), photos: ids("photo"), text_edits: ids("text") }));
    if (saved.size > 0) notifyAdminCountsChanged();
  }

  function itemClass(key: ItemKey) {
    return `transition-all duration-200 ease-out motion-reduce:transition-none ${
      leaving.includes(key) ? "pointer-events-none -translate-y-1 scale-[0.98] opacity-0" : ""
    }`;
  }

  function renderPhoto(photo: ReviewCard["photos"][number]) {
    const key = itemKey.photo(photo.id);
    const draft = drafts.photos[photo.id] ?? null;
    const noteId = fieldIds.photoNote(photo.id);
    const setPhoto = (next: DecisionDraft | null) => {
      const nextDrafts = { ...drafts, photos: { ...drafts.photos } };
      if (next) nextDrafts.photos[photo.id] = next;
      else delete nextDrafts.photos[photo.id];
      // Approve (into the spot chosen, the owner's request at first) is a whole decision; a decline still needs its note.
      if (next?.decision === "approve") commit(key, nextDrafts, noteId);
      else updateDraft(key, () => nextDrafts);
    };
    const approveLabel = !draft || draft.spot.placement === "gallery" ? "Approve for the gallery" : `Approve as ${spotLabel(draft.spot).toLowerCase()}`;
    return (
      <div key={photo.id} id={`review-item-${key}`} tabIndex={-1} className={`flex flex-col gap-2 outline-none ${itemClass(key)}`}>
        <ul>
          <PhotoReviewCard
            photo={photo}
            draft={draft}
            onChange={setPhoto}
            noteField={{ id: noteId, error: itemErrors[key] }}
            warning={conflicts.get(photo.id) ?? null}
            failure={null}
            disabled={form.submitting}
          />
        </ul>
        {draft && (
          <button type="button" className={`${confirmButton} self-start`} disabled={form.submitting} onClick={() => commit(key, drafts, noteId)}>
            {draft.decision === "reject" ? "Decline with this note" : approveLabel}
          </button>
        )}
      </div>
    );
  }

  function renderCard(card: ReviewCard) {
    const { business } = card;
    const headingId = `review-card-${business.id}`;
    const listingKey = itemKey.listing(business.id);
    return (
      <section key={business.id} aria-labelledby={headingId} className="flex flex-col gap-4 rounded-[16px] border border-[#dbe0d9] bg-[#fffdf8] p-4 md:p-5">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h3 id={headingId} className="font-display text-[18px] font-bold text-[#423926]">
            <Link href={`/admin/businesses/${business.id}`} className="hover:underline">
              {business.name}
            </Link>
            <PremiumMark id={business.id} />
          </h3>
          <span className="font-body text-[12px] text-[#596155]">
            {business.status === "approved" ? "Live" : business.status === "pending" ? "Not live yet" : business.status} · waiting since{" "}
            <TimeAgo iso={card.waiting_since} fallback="unknown" />
          </span>
        </div>

        {card.listing && (
          <div id={`review-item-${listingKey}`} tabIndex={-1} className={`flex flex-col gap-2 outline-none ${itemClass(listingKey)}`}>
            <h4 className="font-display text-[13px] font-bold uppercase tracking-wide text-[#596155]">New listing</h4>
            <ListingDecision
              business={business}
              listing={card.listing}
              draft={drafts.listings[business.id] ?? null}
              onDraft={(next: ListingDraft | null) =>
                updateDraft(listingKey, (prev) => {
                  const listings = { ...prev.listings };
                  if (next) listings[business.id] = next;
                  else delete listings[business.id];
                  return { ...prev, listings };
                })
              }
              onCommit={(next: ListingDraft) => commit(listingKey, { ...drafts, listings: { ...drafts.listings, [business.id]: next } }, fieldIds.listingNote(business.id))}
              noteId={fieldIds.listingNote(business.id)}
              error={itemErrors[listingKey] ?? null}
              notice={changedSince.get(listingKey) ?? null}
              disabled={form.submitting}
            />
          </div>
        )}

        {card.photos.length > 0 && (
          <div className="flex flex-col gap-2">
            <h4 className="font-display text-[13px] font-bold uppercase tracking-wide text-[#596155]">Photos ({card.photos.length})</h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{card.photos.map(renderPhoto)}</div>
          </div>
        )}

        {card.text_edits.length > 0 && (
          <div className="flex flex-col gap-2">
            <h4 className="font-display text-[13px] font-bold uppercase tracking-wide text-[#596155]">
              Suggested edits ({card.text_edits.length})
            </h4>
            <ul className="flex flex-col gap-4">
              {card.text_edits.map((edit) => {
                const key = itemKey.text(edit.id);
                const draft = drafts.text[edit.id] ?? newTextDraft(edit);
                return (
                  <div key={edit.id} id={`review-item-${key}`} tabIndex={-1} className={`outline-none ${itemClass(key)}`}>
                    <TextEditReview
                      edit={edit}
                      draft={draft}
                      onDraft={(next: TextDraft) => updateDraft(key, (prev) => ({ ...prev, text: { ...prev.text, [edit.id]: next } }))}
                      onCommit={(next: TextDraft) =>
                        // Deciding is about the owner's words as shown now (the notice said if they changed).
                        commit(
                          key,
                          { ...drafts, text: { ...drafts.text, [edit.id]: { ...next, base_submitted_at: edit.submitted_at } } },
                          next.action === "dismiss" ? fieldIds.textNote(edit.id) : fieldIds.textValue(edit.id)
                        )
                      }
                      valueId={fieldIds.textValue(edit.id)}
                      noteId={fieldIds.textNote(edit.id)}
                      error={itemErrors[key] ?? null}
                      notice={changedSince.get(key) ?? null}
                      disabled={form.submitting}
                      canRewrite={queue?.can_rewrite}
                    />
                  </div>
                );
              })}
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
          New listings, owners&apos; photos and suggested edits to live listings, oldest first. Each decision moves to
          Ready to send; nothing is saved or emailed until you save.
        </p>
      </div>

      {statusLines && (
        <div role="status" className="flex flex-col gap-1 rounded-[12px] border border-[#9ca889] bg-[#f0f5ee] p-4 font-body text-[13px] text-[#253022]">
          <p ref={statusHeading} tabIndex={-1} className="font-display text-[15px] font-bold outline-none">
            {statusLines[0]}
          </p>
          {statusLines.slice(1).map((line) => (
            <p key={line} className={line.startsWith("Couldn't") ? "text-amber-800" : line.includes("wasn't") || line.includes("weren't") ? "text-red-700" : undefined}>
              {line}
            </p>
          ))}
        </div>
      )}

      {queue && (readyCount > 0 || form.summary.title) && (
        <ReadyList
          groups={groups}
          failures={failures}
          needReload={needReload}
          onReload={reloadQueue}
          count={readyCount}
          onChange={change}
          onSave={() => void save()}
          saving={form.submitting}
          reloading={reloading}
          summary={form.summary}
        />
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

      {queue && (
        <section aria-labelledby="waiting-heading" className="flex flex-col gap-4">
          <h3 id="waiting-heading" className="font-display text-[18px] font-bold text-[#423926]">
            Waiting ({counts[type]})
          </h3>
          <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
            {REVIEW_TYPES.map((t) => (
              <button key={t} type="button" aria-pressed={type === t} onClick={() => chooseType(t)} className={chip(type === t)}>
                {REVIEW_TYPE_LABELS[t]} ({counts[t]})
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className="rounded-[16px] border border-[#dbe0d9] bg-white p-8 text-center font-body text-[14px] text-[#596155]">{EMPTY_MESSAGES[type]}</p>
          ) : (
            shown.map(renderCard)
          )}
        </section>
      )}

      {readyCount > 0 && (
        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#dbe0d9] bg-white p-3 shadow-lg sm:p-4">
          {/* On a phone the button says it all; the sentence would cover the page. */}
          <p className="hidden font-body text-[13px] text-[#596155] sm:block">
            {plural(readyCount, "decision", "decisions")} ready to send. Nothing is saved or emailed until you save.
          </p>
          <button type="button" onClick={() => void save()} disabled={form.submitting || reloading} className={`${saveButton} w-full sm:w-auto`}>
            {saveButtonText({ saving: form.submitting, reloading, count: readyCount })}
          </button>
        </div>
      )}
    </div>
  );
}
