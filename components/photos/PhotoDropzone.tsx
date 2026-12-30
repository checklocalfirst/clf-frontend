"use client";

import { useId } from "react";
import { PHOTO_ACCEPT } from "@/lib/compressImage";
import { usePhotoDrop } from "@/lib/photos/usePhotoDrop";

const primaryLabelCls =
  "cursor-pointer rounded-[8px] bg-[#2c4a34] px-6 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022] peer-focus-visible:ring-2 peer-focus-visible:ring-[#2c4a34] peer-focus-visible:ring-offset-2 peer-disabled:cursor-not-allowed";

/**
 * A button that opens the file picker. The real file input is visually hidden but stays
 * focusable, and its label is styled as the button, so keyboard and screen-reader users get
 * the native picker.
 */
export function ChoosePhotoButton({
  children,
  onFiles,
  multiple = false,
  disabled = false,
  accessibleLabel,
  describedBy,
  className = primaryLabelCls,
  accept = PHOTO_ACCEPT,
}: {
  children: string;
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  /** When the visible words aren't enough on a page with several of these ("Replace photo" → which one). Starts with the visible words. */
  accessibleLabel?: string;
  describedBy?: string;
  className?: string;
  accept?: string;
}) {
  const inputId = useId();
  return (
    <>
      <input
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        aria-label={accessibleLabel}
        aria-describedby={describedBy}
        className="peer sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // so choosing the same file again still fires onChange
          if (files.length > 0) onFiles(files);
        }}
      />
      <label htmlFor={inputId} className={className}>
        {children}
      </label>
    </>
  );
}

/**
 * Drop photos here, or choose them.
 *
 * `single` is for an empty photo spot (PLAN §13): one photo, a smaller box, and a picker
 * named after the spot, since a page can have several.
 */
export default function PhotoDropzone({
  onFiles,
  disabled = false,
  single,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  /** One photo, for one spot; `chooseLabel` names the button, e.g. "Choose an owner portrait" (choosePhotoLabel). `what` goes in the box's own words. */
  single?: { chooseLabel: string; what?: "photo" | "logo" };
}) {
  const hintId = useId();
  const what = single?.what ?? "photo";
  const { dragging, dropProps } = usePhotoDrop({ onFiles, disabled });

  return (
    <div
      {...dropProps}
      className={`flex flex-col items-center gap-3 border-2 border-dashed text-center transition-colors ${
        single ? "rounded-[12px] px-4 py-5" : "rounded-[16px] px-6 py-10"
      } ${dragging ? "border-[#2c4a34] bg-[#f0f5ee]" : "border-[#dbe0d9] bg-white"} ${disabled ? "opacity-60" : ""}`}
    >
      {/* Dragging needs a mouse: on a phone the button is the way in, so a spot says less there. */}
      <p className={`font-display font-bold text-[#423926] ${single ? "hidden text-[15px] sm:block" : "text-[18px]"}`}>
        {single ? `Drag ${what === "logo" ? "your logo" : "a photo"} here` : "Drag your photos here"}
      </p>
      <p className={`font-body text-[13px] text-[#596155] ${single ? "hidden sm:block" : ""}`}>or</p>
      <ChoosePhotoButton
        onFiles={onFiles}
        multiple={!single}
        disabled={disabled}
        accessibleLabel={single?.chooseLabel}
        describedBy={hintId}
      >
        {single ? `Choose ${what === "logo" ? "your logo" : "a photo"}` : "Choose photos"}
      </ChoosePhotoButton>
      <p id={hintId} className="font-body text-[12px] text-[#596155]">
        {single
          ? "JPEG, PNG or WebP."
          : "JPEG, PNG or WebP. You can pick several at once."}
      </p>
    </div>
  );
}
