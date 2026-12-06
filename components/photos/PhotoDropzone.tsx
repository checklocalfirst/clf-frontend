"use client";

import { useId, useState, type DragEvent } from "react";
import { PHOTO_ACCEPT } from "@/lib/compressImage";

/**
 * Drop photos here, or choose them. The real file input is visually hidden but stays
 * focusable, and its label is styled as the button, so keyboard and screen-reader users
 * get the native file picker.
 */
export default function PhotoDropzone({
  onFiles,
  disabled = false,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}) {
  const inputId = useId();
  const hintId = useId();
  const [dragging, setDragging] = useState(false);

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault(); // without this the browser opens the dropped file instead
    if (!disabled) setDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    // dragleave also fires when moving onto a child element; only reset when leaving the zone.
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) onFiles(files);
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col items-center gap-3 rounded-[16px] border-2 border-dashed px-6 py-10 text-center transition-colors ${
        dragging ? "border-[#2c4a34] bg-[#f0f5ee]" : "border-[#dbe0d9] bg-white"
      } ${disabled ? "opacity-60" : ""}`}
    >
      <p className="font-display text-[18px] font-bold text-[#423926]">Drag your photos here</p>
      <p className="font-body text-[13px] text-[#596155]">or</p>
      <input
        id={inputId}
        type="file"
        accept={PHOTO_ACCEPT}
        multiple
        disabled={disabled}
        aria-describedby={hintId}
        className="peer sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // so choosing the same file again still fires onChange
          if (files.length > 0) onFiles(files);
        }}
      />
      <label
        htmlFor={inputId}
        className="cursor-pointer rounded-[8px] bg-[#2c4a34] px-6 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022] peer-focus-visible:ring-2 peer-focus-visible:ring-[#2c4a34] peer-focus-visible:ring-offset-2 peer-disabled:cursor-not-allowed"
      >
        Choose photos
      </label>
      <p id={hintId} className="font-body text-[12px] text-[#596155]">
        JPEG, PNG or WebP. Photos from your iPhone work too. You can pick several at once.
      </p>
    </div>
  );
}
