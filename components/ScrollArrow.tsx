"use client";

/**
 * The round "<" / ">" button that scrolls a row of cards or tiles (Meet Your Neighbors,
 * the search page's categories). `label` says what it scrolls, for screen readers.
 */
export default function ScrollArrow({
  direction,
  label,
  onClick,
  disabled = false,
  size = "md",
}: {
  direction: "left" | "right";
  label: string;
  onClick: () => void;
  disabled?: boolean;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "w-8 h-8" : "w-11 h-11";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`${dim} flex-shrink-0 flex items-center justify-center rounded-full border border-[#dbe0d9] bg-white hover:bg-[#f4f3ee] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default disabled:hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a34]`}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        {direction === "left" ? (
          <path d="M10 4L4 8l6 4" stroke="#253022" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M6 4l6 4-6 4" stroke="#253022" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
    </button>
  );
}
