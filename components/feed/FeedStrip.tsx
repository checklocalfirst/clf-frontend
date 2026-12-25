import Image from "next/image";
import Link from "next/link";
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
    <section className="bg-[#faf6e9] py-[56px] md:py-20 flex flex-col gap-6 md:gap-10">
      <div className="px-[30px] md:px-20 flex flex-col gap-3 items-center text-center md:items-start md:text-left">
        <h2 className="font-display font-bold text-[26px] md:text-[56px] text-[#253022] uppercase leading-tight md:leading-none">{COPY.heading}</h2>
        <p className="font-body text-[14px] md:text-[20px] text-[#596155]">{COPY.body}</p>
        {newest.some((p) => p.sample) && <p className="font-mono text-[12px] text-tan-ink uppercase">{COPY.sample}</p>}
      </div>

      <ul className="flex md:grid md:grid-cols-4 gap-3 md:gap-5 overflow-x-auto snap-x px-5 scroll-px-5 md:px-20 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {newest.map((post) => (
          <li key={post.id} className="w-[62vw] max-w-[260px] md:w-auto md:max-w-none flex-shrink-0 snap-start">
            <Link href={`${FEED_PATH}#${post.id}`} className="group flex flex-col gap-3">
              <span className="relative block aspect-[4/5] rounded-[12px] overflow-hidden bg-[#d9d4cc]">
                <Image src={post.photos[0].url} alt={post.photos[0].alt} fill sizes="(min-width: 768px) 25vw, 260px" className="object-cover" />
              </span>
              <span className="flex flex-col gap-1">
                <span className="font-display font-bold text-[15px] md:text-[18px] text-[#253022] leading-tight group-hover:underline">{post.author.name}</span>
                <span className="font-body text-[13px] md:text-[14px] text-[#596155]">{timeAgo(post.postedAt, now) ?? formatDate(post.postedAt)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="px-[30px] md:px-20 flex flex-col md:flex-row items-center gap-4 md:gap-8">
        <Link href={FEED_PATH} className="bg-[#2c4a34] text-[#faf6e9] font-display font-bold text-[14px] md:text-[16px] uppercase px-7 py-4 rounded-[8px] hover:bg-[#253022] transition-colors">
          {COPY.cta}
        </Link>
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="font-body text-[14px] md:text-[17px] text-[#596155] hover:underline">
          On Instagram? Follow {COPY.handle}
        </a>
      </div>
    </section>
  );
}
