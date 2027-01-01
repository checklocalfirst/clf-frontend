import Link from "next/link";
import { stepForItem, stepHref } from "@/lib/listing/steps";
import type { OwnerListing } from "@/lib/listing/types";

/** Unfinished parts of a listing that give shoppers more to do, in the order they help. */
const TIPS: Record<string, string> = {
  links: "Add your website and Instagram, so shoppers can see more of what you do.",
  hours: "Add your hours, so people know when to come by.",
  discount: "Add a member discount. It gives people a reason to pick you first.",
  photos: "Add photos. They're the first thing people look at.",
  owner_story: "Tell people who you are in Meet the owner.",
};
const MOST = 2;

/** Nothing once they're all filled in. */
export default function InsightTips({ listing }: { listing: OwnerListing }) {
  const todo = (listing.completeness?.items ?? [])
    .filter(({ key, done, state }) => key in TIPS && !done && state !== "pending_review")
    .sort((a, b) => Object.keys(TIPS).indexOf(a.key) - Object.keys(TIPS).indexOf(b.key))
    .slice(0, MOST);
  if (todo.length === 0) return null;
  return (
    <section aria-labelledby="tips-title" className="flex flex-col gap-4 rounded-[16px] border border-[#9ca889] bg-[#f0f5ee] p-5 sm:p-7">
      <h3 id="tips-title" className="font-display font-bold text-[20px] text-[#253022]">
        Give people more to click on
      </h3>
      <ul className="flex flex-col gap-3">
        {todo.map((item) => (
          <li key={item.key} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 font-body text-[14px] text-[#253022]">
            {TIPS[item.key]}
            <Link href={stepHref(stepForItem(item))} className="font-semibold text-[#2c4a34] underline">
              Add it<span className="sr-only">: {item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
