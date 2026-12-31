"use client";

import { useEffect, useId, useRef } from "react";
import ContactHistory from "@/components/team/ContactHistory";

/** One business's whole contact history over the page, with the form to log a new contact. */
export default function ContactHistoryDialog({ businessId, businessName, onClose, onChanged }: {
  businessId: number;
  businessName: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // The browser keeps focus inside, closes on Escape, and gives focus back afterwards.
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      // A click on the dimmed page lands on the dialog itself, not on what's in it.
      onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
      className="m-auto max-h-[88vh] w-[min(760px,calc(100vw-32px))] overflow-y-auto rounded-[16px] border border-[#dbe0d9] bg-white p-0 backdrop:bg-black/40"
    >
      <div className="flex flex-col gap-3 p-5 md:p-6">
        <div className="flex items-start justify-between gap-4">
          <h3 id={titleId} className="font-display font-bold text-[20px] text-[#423926]">
            {businessName}
          </h3>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="font-body text-[14px] text-[#2c4a34] underline hover:text-[#253022] cursor-pointer"
          >
            Close
          </button>
        </div>
        <ContactHistory businessId={businessId} businessName={businessName} onChanged={onChanged} />
      </div>
    </dialog>
  );
}
