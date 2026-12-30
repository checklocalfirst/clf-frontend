"use client";

import type { ComponentProps } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import PhotoThumb from "@/components/photos/PhotoThumb";
import PremiumMark from "@/components/admin/PremiumMark";
import { linkButton, saveButton } from "./buttons";
import type { ItemKey, ReadyGroup } from "./drafts";

export const saveLabel = (count: number) => `Save ${count} ${count === 1 ? "decision" : "decisions"} and email owners`;

/** What the save buttons say: what's happening, else what saving would do. */
export function saveButtonText({ saving, reloading, count }: { saving: boolean; reloading: boolean; count: number }): string {
  return saving ? "Saving…" : reloading ? "Reloading…" : saveLabel(count);
}

/**
 * "Ready to send": every decided item, compact and grouped by business, each with a
 * Change link back to the Waiting list. Nothing here is saved until the Save button.
 * An item the API refused because it changed elsewhere offers Reload, which reads the
 * queue again (drafts are kept).
 */
export default function ReadyList({
  groups,
  failures,
  needReload = [],
  onReload,
  count,
  onChange,
  onSave,
  saving,
  reloading = false,
  summary,
}: {
  groups: ReadyGroup[];
  /** Why the API didn't save an item last time. */
  failures: Partial<Record<ItemKey, string>>;
  /** Items refused because they changed elsewhere: the queue must be read again. */
  needReload?: readonly ItemKey[];
  onReload?: () => void;
  count: number;
  onChange: (key: ItemKey) => void;
  onSave: () => void;
  saving: boolean;
  /** The queue is being read again (Reload): nothing can change until it's back. */
  reloading?: boolean;
  summary: ComponentProps<typeof ErrorSummary>;
}) {
  const busy = saving || reloading;
  return (
    <section aria-labelledby="ready-heading" className="flex flex-col gap-4 rounded-[16px] border-2 border-[#2c4a34] bg-white p-4 md:p-5">
      <div className="flex flex-col gap-1">
        <h3 id="ready-heading" className="font-display text-[18px] font-bold text-[#253022]">
          Ready to send ({count})
        </h3>
        <p className="font-body text-[13px] text-[#596155]">
          Nothing is saved or emailed until you save. Each owner gets one email about everything decided for them.
        </p>
      </div>

      {groups.map(({ business, items }) => (
        <div key={business.id} className="flex flex-col gap-2">
          <h4 className="font-display text-[14px] font-bold text-[#423926]">{business.name}<PremiumMark id={business.id} /></h4>
          <ul className="flex flex-col divide-y divide-[#eef0ec] rounded-[10px] border border-[#dbe0d9]">
            {items.map((item) => (
              <li key={item.key} aria-label={item.label} className="flex items-start gap-3 px-3 py-2">
                {item.thumbnail !== null || item.key.startsWith("photo:") ? (
                  <PhotoThumb src={item.thumbnail} alt={item.subject} sizes="48px" className="h-12 w-12 flex-shrink-0 rounded-[6px]" />
                ) : null}
                <div className="flex min-w-0 flex-1 flex-col gap-[2px] font-body text-[13px]">
                  <p className="text-[#596155]">{item.subject}</p>
                  <p className={`font-semibold ${item.approved ? "text-[#2c4a34]" : "text-red-800"}`}>{item.decision}</p>
                  {item.note && <p className="whitespace-pre-line text-[#423926]">&ldquo;{item.note}&rdquo;</p>}
                  {failures[item.key] && (
                    <p role="alert" className="text-[12px] text-red-700">
                      Not saved: {failures[item.key]}
                    </p>
                  )}
                  {failures[item.key] && onReload && needReload.includes(item.key) && (
                    <button type="button" className={`${linkButton} self-start`} disabled={busy} onClick={onReload}>
                      Reload<span className="sr-only"> the latest for {item.subject}</span>
                    </button>
                  )}
                </div>
                <button type="button" className={linkButton} disabled={busy} onClick={() => onChange(item.key)}>
                  Change<span className="sr-only"> the decision on {item.subject}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <ErrorSummary {...summary} />
      <button type="button" className={`${saveButton} self-start`} onClick={onSave} disabled={busy || count === 0}>
        {saveButtonText({ saving, reloading, count })}
      </button>
    </section>
  );
}
