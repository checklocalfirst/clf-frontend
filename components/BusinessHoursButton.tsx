"use client";

import { useId, useRef, useState } from "react";
import { useIsListingPreview } from "@/components/listing/ListingPreview";
import { trackBusinessEvent, type BusinessHours } from "@/lib/directory";
import { useModalFocus } from "@/lib/a11y/useModalFocus";
import { DAY_KEYS, DAY_LABELS, formatDayRange, isOpenNow, todayKey } from "@/lib/hours";

interface BusinessHoursButtonProps {
  slug: string;
  hours: BusinessHours;
  businessName: string;
  className: string;
}

/**
 * "View Hours" and the dialog it opens: the week's hours with today in bold, and an
 * "Open now / Closed now" badge on Reno time (lib/hours.ts). A modal dialog for keyboard
 * and screen-reader users: focus moves in and stays in, Escape or a click outside closes it,
 * and focus returns to the button.
 */
export default function BusinessHoursButton({ slug, hours, businessName, className }: BusinessHoursButtonProps) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModalFocus(panel, { open, onClose: () => setOpen(false) });

  const preview = useIsListingPreview();

  function show() {
    if (!preview) void trackBusinessEvent(slug, "hours_click");
    setOpen(true);
  }

  const today = todayKey();
  const openNow = isOpenNow(hours);

  return (
    <>
      <button type="button" onClick={show} aria-haspopup="dialog" className={className}>
        View Hours
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4"
          onClick={() => setOpen(false)}
        >
          <div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="w-full max-w-[440px] bg-[#faf6e9] border border-[#dbe0d9] rounded-[16px] p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id={titleId} className="font-display font-bold text-[24px] text-[#423926] truncate">
                <span className="sr-only">Hours for </span>
                {businessName}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="flex-shrink-0 text-[#423926] hover:opacity-70 transition-opacity text-[30px] leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            {openNow !== null && (
              <span
                className={`self-start font-display font-bold text-[16px] px-3 py-1 rounded-full ${
                  openNow ? "bg-[#2c4a34] text-white" : "bg-[#dbe0d9] text-[#596155]"
                }`}
              >
                {openNow ? "Open now" : "Closed now"}
              </span>
            )}

            <ul className="flex flex-col gap-2">
              {DAY_KEYS.map((day) => (
                <li
                  key={day}
                  aria-current={day === today ? "date" : undefined}
                  className={`flex items-center justify-between font-body text-[18px] ${
                    day === today ? "font-bold text-[#253022]" : "text-[#596155]"
                  }`}
                >
                  <span>{DAY_LABELS[day]}</span>
                  <span>{formatDayRange(hours[day])}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
