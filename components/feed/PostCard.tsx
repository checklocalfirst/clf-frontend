"use client";

import Image from "next/image";
import { formatDate } from "@/lib/dates";
import { timeAgo } from "@/lib/feed/feed";
import type { FeedAuthor, FeedPost } from "@/lib/feed/types";
import { INSTAGRAM_URL } from "@/lib/site";
import PostPhotos from "./PostPhotos";

const isCheckLocalFirst = (author: FeedAuthor) => author.href === INSTAGRAM_URL;

/** The round picture beside a name: our logo for our own posts, else the business's initial. */
function Avatar({ author }: { author: FeedAuthor }) {
  return (
    <span aria-hidden="true" className="w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center bg-[#2c4a34] text-[#faf6e9] font-display font-bold text-[18px] uppercase">
      {isCheckLocalFirst(author) ? (
        <Image src="/clfheadlogo.png" alt="" width={26} height={26} className="object-contain w-[26px] h-[26px]" />
      ) : (
        author.name.replace(/^The /, "").charAt(0)
      )}
    </span>
  );
}

/** One post: who, photos, caption, when. No like or comment counts, on purpose. */
export default function PostCard({ post, now, eager = false }: { post: FeedPost; now: number; eager?: boolean }) {
  const { author } = post;
  const ours = isCheckLocalFirst(author);
  const subtitle = [author.place, author.categories[0]?.name].filter(Boolean).join(" · ");

  return (
    <article id={post.id} aria-labelledby={`${post.id}-name`} className="scroll-mt-[80px] bg-white border-y sm:border border-[#dbe0d9] sm:rounded-[12px] overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <Avatar author={author} />
        <div className="min-w-0 flex-1">
          <h2 id={`${post.id}-name`} className="font-display font-bold text-[16px] text-[#253022] leading-tight truncate">
            <a href={author.href} className="hover:underline">{author.name}</a>
          </h2>
          {subtitle && <p className="font-body text-[13px] text-[#596155] truncate">{subtitle}</p>}
        </div>
        {post.sample && (
          <span className="flex-shrink-0 border border-[#7a6a4d] text-tan-ink font-mono text-[11px] uppercase rounded-full px-2 py-[2px]">Sample</span>
        )}
      </div>

      <PostPhotos photos={post.photos} eager={eager} />

      <div className="px-4 pt-3 pb-4 flex flex-col gap-2">
        <p className="font-body text-[15px] text-[#151814] leading-[1.55] whitespace-pre-line">{post.caption}</p>
        <div className="flex items-center justify-between gap-4">
          <time dateTime={post.postedAt} className="font-body text-[13px] text-[#596155]">
            {timeAgo(post.postedAt, now) ?? formatDate(post.postedAt)}
          </time>
          <a href={author.href} className="font-display font-bold text-[13px] text-[#2c4a34] uppercase underline underline-offset-4 py-1">
            {ours ? "Our Instagram" : "See their listing"}
            {!ours && <span className="sr-only">: {author.name}</span>}
          </a>
        </div>
      </div>
    </article>
  );
}
