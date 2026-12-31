import type { ListingWords } from "@/app/businesses/[slug]/_components/ListingSections";

/**
 * What the grey example answers on "Tell us about your business" (AboutQuestions) turn into
 * once our team has written them up, so an owner who typed a sentence or two sees what's
 * coming (Tessa, Dec 2026). Keep these in step with those examples.
 */
const ABOUT = `Furnishing a first place is more fun when every piece has a past. Come in for vintage furniture with plenty of life left in it, and leave with a handmade gift you didn't know you needed.

The owner refinishes every piece personally, so no two turn out quite the same. If you spot one you love, don't wait on it.

Dogs are always welcome, and there's parking out back for loading up.`;

const OWNER = `Hi! It all started with one old dresser in my garage. Then there was another, and another, until refinishing furniture turned into a shop of my own. My favorite part is seeing a piece in its new home.

When I'm not working, I'm usually hiking with my dog or hunting for the next great find at an estate sale. I grew up in Reno, and my kids help out on Saturdays, so come say hi to the whole crew!`;

/** Longer than this and it's already written: they see their own. */
const WRITTEN = 400;

function Note() {
  return (
    <span className="mt-[calc(16px*var(--ui,1))] flex flex-wrap items-center gap-x-[calc(10px*var(--ui,1))] gap-y-[calc(6px*var(--ui,1))] font-body text-[length:calc(14px*var(--ui,1))] leading-[1.4] text-[#253022]">
      <span className="rounded-full bg-[#253022] px-[calc(10px*var(--ui,1))] py-[calc(5px*var(--ui,1))] font-display text-[length:calc(12px*var(--ui,1))] font-bold uppercase leading-none text-white">
        Example
      </span>
      You give us a couple sentences, and we turn them into this.
    </span>
  );
}

/** Example write-ups for the places where the owner's own words are still short. */
export function exampleWords(listing: { description?: string | null; about_owner?: string | null }): ListingWords {
  const short = (text?: string | null) => (text?.trim().length ?? 0) < WRITTEN;
  return {
    about: short(listing.description) ? { text: ABOUT, note: <Note /> } : undefined,
    owner: short(listing.about_owner) ? { text: OWNER, note: <Note /> } : undefined,
  };
}
