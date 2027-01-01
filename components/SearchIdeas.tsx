import Link from "next/link";
import { searchHref } from "@/lib/search/paging";

/** How long each idea takes to go by, so a longer list doesn't move faster. */
const SECONDS_PER_IDEA = 3.5;

/**
 * Things to search for, moving along in a strip; each opens its search. It holds still under
 * the pointer and while a link has keyboard focus. Visitors who ask for less motion get a
 * still row they can scroll.
 */
export default function SearchIdeas({ ideas }: { ideas: readonly string[] }) {
  return (
    <nav aria-label="Ideas to search for" className="overflow-hidden bg-forest motion-reduce:overflow-x-auto">
      <div
        className="flex w-max animate-marquee hover:[animation-play-state:paused] has-focus-visible:[animation-play-state:paused]"
        style={{ animationDuration: `${ideas.length * SECONDS_PER_IDEA}s` }}
      >
        {/* Twice, back to back, so the loop has no gap. Only the first counts for keyboards and screen readers. */}
        {[false, true].map((copy) => (
          <ul key={String(copy)} aria-hidden={copy} className={`flex ${copy ? "motion-reduce:hidden" : ""}`}>
            {ideas.map((idea) => (
              <li key={idea} className="flex items-center">
                <Link
                  href={searchHref({ q: idea.toLowerCase() })}
                  // Dozens of links: prefetching each would run dozens of searches per visit.
                  prefetch={false}
                  tabIndex={copy ? -1 : undefined}
                  className="whitespace-nowrap px-5 py-5 md:px-7 md:py-7 font-body text-[19px] md:text-[22px] text-cream-warm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
                >
                  {idea}
                </Link>
                <span aria-hidden="true" className="size-1.5 rounded-full bg-cream-warm/60" />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </nav>
  );
}
