"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";

/**
 * The window behind "Adjust", for a photo (PhotoFramer) or a logo (LogoFramer): a title, a
 * line of help, the thing to adjust, and Save, reset and Cancel.
 *
 * A native <dialog> opened with showModal(), so the page behind is inert, Tab stays inside
 * and Escape closes it.
 */
export default function AdjustDialog({
  title,
  help,
  resetLabel,
  saving,
  focusRef,
  onSave,
  onReset,
  onClose,
  children,
}: {
  title: string;
  help: string;
  resetLabel: string;
  saving: boolean;
  /** Focused when it opens: the frame to drag in. */
  focusRef: RefObject<HTMLElement | null>;
  onSave: () => void;
  onReset: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const helpId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // jsdom (tests) has no showModal; an open attribute shows it the same way there.
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    focusRef.current?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, [focusRef]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={helpId}
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) onClose();
      }}
      className="m-auto w-[min(640px,calc(100vw-32px))] rounded-[16px] border border-[#dbe0d9] bg-white p-0 backdrop:bg-black/50"
    >
      <div className="flex flex-col gap-4 p-5 md:p-6">
        <div>
          <h2 id={titleId} className="font-display text-[18px] font-bold text-[#423926]">
            {title}
          </h2>
          <p id={helpId} className="mt-1 font-body text-[13px] text-[#596155]">
            {help}
          </p>
        </div>

        {children}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="rounded-[8px] bg-[#2c4a34] px-5 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={onReset}
            disabled={saving}
            className="rounded-[8px] border border-[#dbe0d9] px-4 py-[9px] font-display text-[12px] font-bold uppercase text-[#423926] transition-colors hover:border-[#b7a78c] disabled:opacity-60"
          >
            {resetLabel}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="ml-auto px-2 py-[9px] font-display text-[12px] font-bold uppercase text-[#596155] transition-colors hover:text-[#423926] disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </div>
    </dialog>
  );
}
