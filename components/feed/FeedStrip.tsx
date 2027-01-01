import Image from "next/image";
import Link from "next/link";
import { Section, SECONDARY_BUTTON, SectionHeading } from "@/components/membership/sections";
import { timeAgo } from "@/lib/feed/feed";
import { FEED_PATH } from "@/lib/feed/posts";
import type { FeedPost } from "@/lib/feed/types";
import { formatDate } from "@/lib/dates";
import { INSTAGRAM_URL } from "@/lib/site";

const COPY = {
  heading: "Fresh from the Local Feed",
  body: "The newest posts from local businesses. No account needed.",
  cta: "See the Local Feed",
  handle: "@checklocalfirstreno",
  sample: "Sample posts for this preview",
};

const HOW_MANY = 4;

/** The home page's look at the Local Feed: the newest four posts, swiped on a phone. */
export default function FeedStrip({ posts, now }: { posts: FeedPost[]; now: number }) {
  const newest = posts.slice(0, HOW_MANY);

  return (
    <Section>
      <SectionHeading title={COPY.heading}>
        {COPY.body}
        {newest.some((p) => p.sample) && <span className="accent-type mt-3 block text-[16px]">{COPY.sample}</span>}
      </SectionHeading>

      {/* On a phone the row runs to the screen's edges, so the next post peeks in. */}
      <ul className="-mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {newest.map((post) => (
          <li key={post.id} className="w-[66vw] max-w-[280px] flex-shrink-0 snap-start md:w-auto md:max-w-none">
            <Link href={`${FEED_PATH}#${post.id}`} className="group flex flex-col gap-3 text-brown">
              <span className="relative block aspect-[4/5] overflow-hidden rounded-[20px] bg-warm-gray">
                <Image src={post.photos[0].url} alt={post.photos[0].alt} fill sizes="(min-width: 768px) 25vw, 280px" className="object-cover" />
              </span>
              <span className="flex flex-col gap-1">
                <span className="font-display font-bold text-[19px] lg:text-[22px] leading-tight group-hover:underline">{post.author.name}</span>
                <span className="font-body text-[16px] md:text-[17px]">{timeAgo(post.postedAt, now) ?? formatDate(post.postedAt)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-9 flex flex-col items-center gap-5 text-center md:mt-12">
        <Link href={FEED_PATH} className={SECONDARY_BUTTON}>
          {COPY.cta}
        </Link>
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="font-body text-[17px] md:text-[19px] text-brown underline underline-offset-4 hover:text-forest-dark">
          On Instagram? Follow {COPY.handle}
        </a>
      </div>
    </Section>
  );
}
