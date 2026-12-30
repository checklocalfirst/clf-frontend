import Link from "next/link";
import { isStepDone, stepHref, stepsFor, type StepKey } from "@/lib/listing/steps";
import type { OwnerListing } from "@/lib/listing/types";

/**
 * "All parts of your listing": jump to any part of the listing. Folded away by default so each screen stays
 * about one thing; a native <details> works with a keyboard and screen readers as-is.
 */
export default function StepList({ current, listing }: { current: StepKey; listing: OwnerListing }) {
  const steps = stepsFor(listing);
  return (
    <details className="group rounded-[10px] border border-[#dbe0d9] bg-white">
      <summary className="cursor-pointer list-none px-4 py-3 font-body text-[13px] text-[#423926] flex items-center justify-between">
        <span>All parts of your listing</span>
        <span aria-hidden="true" className="transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <nav aria-label="Listing steps" className="border-t border-[#dbe0d9]">
        <ol className="flex flex-col py-1">
          {steps.map((s) => {
            const done = isStepDone(s.key, listing);
            const isCurrent = s.key === current;
            return (
              <li key={s.key}>
                <Link
                  href={stepHref(s.key)}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`flex items-center gap-3 px-4 py-2 font-body text-[13px] hover:bg-[#f0f5ee] ${
                    isCurrent ? "font-semibold text-[#2c4a34]" : "text-[#423926]"
                  }`}
                >
                  <span aria-hidden="true" className="w-4 text-center text-[#2c4a34]">
                    {done ? "✓" : isCurrent ? "•" : ""}
                  </span>
                  {s.label}
                  {done && <span className="sr-only"> (done)</span>}
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>
    </details>
  );
}
