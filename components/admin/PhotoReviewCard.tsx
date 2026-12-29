"use client";

import FormField from "@/components/FormField";
import PhotoThumb from "@/components/photos/PhotoThumb";
import { requestedSpot, reviewSpotsFor, type QueuedPhoto, type ReviewDecision } from "@/lib/admin/photos";
import { spotFromKey, spotKey, spotLabel, type PhotoSpot } from "@/lib/photos/model";
import TimeAgo from "./TimeAgo";

/** A decision being made in the browser, before the batch is submitted. */
export interface DecisionDraft {
  decision: "approve" | "reject";
  /**
   * Where it goes when approved. Starts as the spot the owner asked for (PLAN §13), and is
   * kept when switching back and forth so nothing is lost.
   */
  spot: PhotoSpot;
  /** Required when declining; emailed to the owner. */
  note: string;
}

/** A fresh decision for this photo, with the owner's requested spot already chosen. */
export function newDraft(decision: DecisionDraft["decision"], photo: QueuedPhoto): DecisionDraft {
  return { decision, spot: requestedSpot(photo), note: "" };
}

/** The API's form of a draft. Exported so every page that renders these cards sends the same thing. */
export function draftToDecision(photoId: number, draft: DecisionDraft): ReviewDecision {
  if (draft.decision === "reject") return { photo_id: photoId, decision: "reject", note: draft.note.trim() };
  const { spot } = draft;
  return spot.placement === "timeline"
    ? { photo_id: photoId, decision: "approve", placement: spot.placement, timeline_slot: spot.slot }
    : { photo_id: photoId, decision: "approve", placement: spot.placement };
}

// Ready-made notes, emailed to the owner as written. They invite another photo and never
// say what was wrong with this one (Tessa, Dec 2026).
const QUICK_NOTES = [
  { label: "Photo guide", text: "We'd love a photo here that matches our photo guide. You can add one any time, or we can come take some for you." },
  { label: "Without text", text: "We'd love a photo here without words or graphics on it, so your business is what people see first." },
  { label: "Show the business", text: "We'd love a photo here of your space, your products, or you at work." },
  { label: "Logo spot", text: "Your logo has its own spot now, beside your business name. We'd love a photo of your business here." },
];

const DECISIONS: { value: DecisionDraft["decision"]; label: string; on: string }[] = [
  { value: "approve", label: "Approve", on: "border-[#2c4a34] bg-[#2c4a34] text-white" },
  { value: "reject", label: "Decline", on: "border-red-700 bg-red-700 text-white" },
];

const chip =
  "rounded-full border border-[#dbe0d9] px-3 py-1 font-body text-[12px] text-[#423926] transition-colors hover:border-[#b7a78c] cursor-pointer disabled:opacity-60";

/**
 * One photo in the review queue: look at it, then approve into a spot (the owner's choice is
 * pre-selected) or decline with a note. Self-contained so any review page can render it.
 */
export default function PhotoReviewCard({
  photo,
  draft,
  onChange,
  noteField,
  warning,
  failure,
  disabled,
}: {
  photo: QueuedPhoto;
  draft: DecisionDraft | null;
  /** Null clears the decision. */
  onChange: (draft: DecisionDraft | null) => void;
  /** id and error for the note box, from the queue's form hook. */
  noteField: { id: string; error?: string };
  /** e.g. two photos of one business both set as the main photo. */
  warning: string | null;
  /** Why the API didn't save this photo's decision last time. */
  failure: string | null;
  disabled: boolean;
}) {
  const label = `Photo from ${photo.business.name}${photo.caption ? `: ${photo.caption}` : ""}`;
  const radioName = `decision-${photo.id}`;
  const requested = requestedSpot(photo);

  function choose(decision: DecisionDraft["decision"]) {
    onChange(draft ? { ...draft, decision } : newDraft(decision, photo));
  }

  return (
    <li
      aria-label={label}
      className={`flex flex-col gap-3 rounded-[12px] border bg-white p-3 ${
        draft?.decision === "approve" ? "border-[#2c4a34]" : draft?.decision === "reject" ? "border-red-300" : "border-[#dbe0d9]"
      }`}
    >
      {photo.preview_url ? (
        // The whole photo, uncropped: whatever is approved here may be shown in any crop.
        <a href={photo.full_url ?? photo.preview_url} target="_blank" rel="noopener noreferrer" title="Open full size in a new tab">
          <PhotoThumb
            src={photo.preview_url}
            alt={label}
            sizes="(min-width: 768px) 33vw, 100vw"
            className="aspect-[4/3] rounded-[8px]"
            fit="contain"
          />
        </a>
      ) : (
        <PhotoThumb src={null} alt={label} sizes="1px" className="aspect-[4/3] rounded-[8px]" />
      )}

      <div className="flex flex-col gap-1 font-body text-[13px]">
        <p className={photo.caption ? "text-[#423926]" : "italic text-[#596155]"}>{photo.caption || "No caption"}</p>
        <p id={`requested-${photo.id}`} className="text-[12px] font-semibold text-[#2c4a34]">
          Owner asked for: {spotLabel(requested)}
        </p>
        <p className="text-[12px] text-[#596155]">
          Uploaded <TimeAgo iso={photo.uploaded_at} fallback="at an unknown time" />
        </p>
      </div>

      <fieldset disabled={disabled} className="flex flex-col gap-2">
        <legend className="sr-only">Decision for {label}</legend>
        <div className="flex gap-2">
          {DECISIONS.map(({ value, label: text, on }) => (
            <label
              key={value}
              className={`flex-1 rounded-[8px] border px-3 py-2 text-center font-display text-[12px] font-bold uppercase transition-colors cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#2c4a34] has-[:focus-visible]:ring-offset-1 ${
                draft?.decision === value ? on : "border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
              }`}
            >
              <input
                type="radio"
                name={radioName}
                value={value}
                checked={draft?.decision === value}
                onChange={() => choose(value)}
                className="sr-only"
              />
              {text}
            </label>
          ))}
        </div>

        {draft?.decision === "approve" && (
          <FormField
            as="select"
            label="Placement"
            id={`placement-${photo.id}`}
            // The select starts on the owner's choice; this says which one it was.
            aria-describedby={`requested-${photo.id}`}
            hint={draft.spot.placement === "main" ? "If this is a logo, choose Logo instead. The main photo is always a photo." : undefined}
            value={spotKey(draft.spot)}
            onChange={(e) => onChange({ ...draft, spot: spotFromKey(e.target.value) ?? draft.spot })}
          >
            {reviewSpotsFor(photo).map((spot) => (
              <option key={spotKey(spot)} value={spotKey(spot)}>
                {spotLabel(spot)}
              </option>
            ))}
          </FormField>
        )}

        {draft?.decision === "reject" && (
          <>
            <FormField
              as="textarea"
              label="Note to the owner (required)"
              id={noteField.id}
              error={noteField.error}
              hint="Emailed to the owner. Say what we'd love to see, not what was wrong."
              value={draft.note}
              maxLength={500}
              onChange={(e) => onChange({ ...draft, note: e.target.value })}
            />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Common reasons">
              {QUICK_NOTES.map((quick) => (
                <button
                  key={quick.label}
                  type="button"
                  className={chip}
                  onClick={() => onChange({ ...draft, note: draft.note.trim() ? `${draft.note.trim()} ${quick.text}` : quick.text })}
                >
                  {quick.label}
                </button>
              ))}
            </div>
          </>
        )}
      </fieldset>

      {warning && <p className="font-body text-[12px] text-amber-800">{warning}</p>}
      {failure && (
        <p role="alert" className="font-body text-[12px] text-red-700">
          Not saved: {failure}
        </p>
      )}

      {draft && (
        <button
          type="button"
          onClick={() => onChange(null)}
          disabled={disabled}
          className="self-start font-display text-[11px] font-bold uppercase text-[#596155] transition-colors hover:text-[#253022] cursor-pointer disabled:opacity-60"
        >
          Clear decision
        </button>
      )}
    </li>
  );
}
