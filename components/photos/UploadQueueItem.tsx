"use client";

import FormField from "@/components/FormField";
import type { UploadItem } from "@/lib/photos/useUploadQueue";
import PhotoThumb from "./PhotoThumb";

const linkButton =
  "font-display text-[11px] font-bold uppercase text-[#596155] transition-colors hover:text-[#253022] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60";

function ProgressBar({ value, label }: { value: number; label: string }) {
  const percent = Math.round(value * 100);
  return (
    <div className="flex items-center gap-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 flex-1 overflow-hidden rounded-full bg-[#efe9dc]"
      >
        <div className="h-full rounded-full bg-[#2c4a34] transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      <span className="w-10 text-right font-body text-[12px] tabular-nums text-[#596155]">{percent}%</span>
    </div>
  );
}

/** One picked photo: its thumbnail, what's happening to it, and what the owner can do. */
export default function UploadQueueItem({
  item,
  logo = false,
  busy,
  onCaptionChange,
  onRemove,
  onRetry,
}: {
  item: UploadItem;
  /** A logo is shown whole, and needs no caption. */
  logo?: boolean;
  /** A batch is uploading: editing and removing wait until it's done. */
  busy: boolean;
  onCaptionChange: (caption: string) => void;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const { state } = item;
  return (
    <li className="flex gap-4 rounded-[12px] border border-[#dbe0d9] bg-white p-3">
      <PhotoThumb
        src={item.previewUrl}
        alt={`Preview of ${item.name}`}
        sizes="96px"
        className="aspect-square w-24 flex-shrink-0 self-start rounded-[8px]"
        fit={logo ? "contain" : "cover"}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="truncate font-body text-[13px] font-semibold text-[#423926]" title={item.name}>
          {item.name}
        </p>

        {state === "preparing" && <p className="font-body text-[12px] text-[#596155]">Getting it ready…</p>}
        {state === "uploading" && <ProgressBar value={item.progress} label={`Uploading ${item.name}`} />}
        {(state === "blocked" || state === "failed") && item.error && (
          <p className="font-body text-[12px] text-red-700">{item.error}</p>
        )}
        {item.warning && state !== "blocked" && (
          <p className="font-body text-[12px] text-amber-800">{item.warning}</p>
        )}
        {item.notes.map((note) => (
          <p key={note} className="font-body text-[12px] text-[#596155]">
            {note}
          </p>
        ))}

        {!logo && (state === "ready" || state === "failed") && (
          <FormField
            label="Caption (optional)"
            id={`${item.key}-caption`}
            value={item.caption}
            maxLength={200}
            disabled={busy}
            placeholder="e.g. Our new patio, or This is me"
            onChange={(e) => onCaptionChange(e.target.value)}
          />
        )}

        <div className="flex gap-4">
          {state === "failed" && (
            <button type="button" onClick={onRetry} disabled={busy} className={linkButton}>
              Try again
            </button>
          )}
          {state !== "uploading" && (
            <button
              type="button"
              onClick={onRemove}
              disabled={busy && state !== "blocked"}
              aria-label={`Remove ${item.name}`}
              className={linkButton}
            >
              Remove
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
