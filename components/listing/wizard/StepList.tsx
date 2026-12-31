import Link from "next/link";
import { buildParts, isBuilding, isStepDone, stepHref, stepsFor, type BuildPart, type StepKey } from "@/lib/listing/steps";
import type { OwnerListing } from "@/lib/listing/types";

/** A listing that's been submitted: every part on its own, in the same order. */
function editParts(listing: OwnerListing): BuildPart[] {
  const submitted = listing.status === "approved" || !!listing.listing_submitted_at;
  return stepsFor(listing)
    .filter((s) => s.key !== "review" || !submitted)
    .map((s) => ({ label: s.label, done: isStepDone(s.key, listing) === true, href: stepHref(s.key), steps: [s.key] }));
}

/** A green check when it's done; until then its number, or an empty circle. */
function Mark({ done, number }: { done: boolean; number: number | null }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-[1px] flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold ${
        done ? "border-[#2c4a34] bg-[#2c4a34] text-white" : "border-[#b7a78c] bg-white text-[#596155]"
      }`}
    >
      {done ? "✓" : number}
    </span>
  );
}

/**
 * "All parts of your listing": what's done and what's left, in the order it's asked for, and
 * a way to jump to any part. While signing up it's the same eight steps as the "4 of 8" at
 * the top. Folded away by default so each screen stays about one thing; a native <details>
 * works with a keyboard and screen readers as-is.
 */
export default function StepList({ current, listing }: { current: StepKey; listing: OwnerListing }) {
  const building = isBuilding(listing);
  const parts = building ? buildParts(listing) : editParts(listing);
  const doneCount = parts.filter((p) => p.done).length;
  return (
    <details className="group rounded-[10px] border border-[#dbe0d9] bg-white">
      <summary className="cursor-pointer list-none px-4 py-3 font-body text-[13px] text-[#423926] flex items-center justify-between gap-3">
        <span>All parts of your listing</span>
        <span className="flex items-center gap-3 text-[#596155]">
          {building && `${doneCount} done, ${parts.length - doneCount} to go`}
          <span aria-hidden="true" className="transition-transform group-open:rotate-180">
            ▾
          </span>
        </span>
      </summary>
      <nav aria-label="Listing steps" className="border-t border-[#dbe0d9]">
        <ol className="flex flex-col py-2">
          {parts.map((part, i) => {
            const isCurrent = part.steps.includes(current);
            return (
              <li
                key={part.label}
                className={`flex items-start gap-3 px-4 py-2 font-body text-[14px] ${isCurrent ? "bg-[#f0f5ee]" : ""}`}
              >
                <Mark done={part.done} number={building ? i + 1 : null} />
                <div className="flex min-w-0 flex-col gap-1 pt-[2px]">
                  <span className="flex flex-wrap items-baseline gap-x-3">
                    {part.href ? (
                      <Link
                        href={part.href}
                        aria-current={isCurrent ? "step" : undefined}
                        className={`hover:underline ${isCurrent ? "font-semibold text-[#2c4a34]" : "text-[#423926]"}`}
                      >
                        {part.label}
                        {part.done && <span className="sr-only"> (done)</span>}
                      </Link>
                    ) : (
                      <span className={part.done ? "text-[#423926]" : "text-[#596155]"}>
                        {part.label}
                        {part.done && <span className="sr-only"> (done)</span>}
                      </span>
                    )}
                    {isCurrent && <span className="text-[12px] text-[#2c4a34]">You&apos;re here</span>}
                    {part.note && <span className="text-[12px] text-[#596155]">{part.note}</span>}
                  </span>
                  {part.more && (
                    <span className="flex flex-wrap gap-x-4 text-[12px]">
                      {part.more.map((s) => (
                        <Link key={s.key} href={stepHref(s.key)} className="text-[#2c4a34] underline">
                          {s.label}
                        </Link>
                      ))}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </nav>
    </details>
  );
}
