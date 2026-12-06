import Link from "next/link";
import { flowFor, stepForItem, stepHref, STEPS } from "@/lib/listing/steps";
import type { CompletenessItem, OwnerListing } from "@/lib/listing/types";

/** Plain-English status for one checklist line. */
export function itemStatus(item: Pick<CompletenessItem, "done" | "required" | "state">): string {
  if (item.state === "pending_review") return "In review";
  if (item.done) return "Done";
  return item.required ? "Needed" : "Optional";
}

const STATUS_CLS: Record<string, string> = {
  Done: "text-[#2c4a34]",
  "In review": "text-[#8a5a00]",
  Needed: "text-[#b3261e] font-semibold",
  Optional: "text-[#596155]",
};

/**
 * The listing checklist from the API's `completeness` (PLAN §10.2), each line linking to
 * the wizard step that fixes it. Shown on the dashboard home and the review step.
 * Against an API without completeness, it lists the steps without a status.
 */
export default function CompletenessChecklist({
  listing,
  editLabel = "Edit",
}: {
  listing: Pick<OwnerListing, "completeness" | "business_tier">;
  editLabel?: string;
}) {
  const items = listing.completeness?.items;

  if (!items) {
    const steps = [STEPS.business, ...flowFor(listing).filter((s) => s.key !== "review")];
    return (
      <ul className="flex flex-col divide-y divide-[#dbe0d9]">
        {steps.map((s) => (
          <li key={s.key} className="flex items-center justify-between gap-4 py-3">
            <span className="font-body text-[14px] text-[#423926]">{s.label}</span>
            <Link href={stepHref(s.key)} className="font-display font-bold text-[13px] text-[#2c4a34] underline">
              {editLabel}
              <span className="sr-only"> {s.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-[#dbe0d9]">
      {items.map((item) => {
        const status = itemStatus(item);
        return (
          <li key={item.key} className="flex items-start gap-3 py-3">
            <span
              aria-hidden="true"
              className={`w-5 h-5 flex-shrink-0 rounded-full flex items-center justify-center text-[11px] ${
                item.done ? "bg-[#2c4a34] text-white" : "border border-[#b7a78c]"
              }`}
            >
              {item.done ? "✓" : ""}
            </span>
            <span className="flex-1 min-w-0 flex flex-col">
              <span className="font-body text-[14px] text-[#423926]">{item.label}</span>
              {!item.done && item.hint && item.state !== "pending_review" && (
                <span className="font-body text-[12px] text-[#596155]">{item.hint}</span>
              )}
            </span>
            <span className={`font-body text-[12px] whitespace-nowrap ${STATUS_CLS[status]}`}>{status}</span>
            <Link
              href={stepHref(stepForItem(item))}
              className="font-display font-bold text-[13px] text-[#2c4a34] underline underline-offset-2"
            >
              {editLabel}
              <span className="sr-only"> {item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
