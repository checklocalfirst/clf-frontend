"use client";

import Image from "next/image";
import { Grid3x3, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PageTop } from "@/components/membership/sections";
import { feedCategories, postsInCategory } from "@/lib/feed/feed";
import type { FeedPost } from "@/lib/feed/types";
import { CategoryIcon } from "@/lib/search/categoryIcons";
import PostCard from "./PostCard";

const COPY = {
  heading: "Local Feed",
  intro: "See what local businesses are sharing. Newest first, no ads, and you don't need an account.",
  sampleNotice:
    "This is a preview. Posts marked Sample use photos from real listings, but the captions and times are made up. The owners didn't write them.",
  end: "You're All Caught Up",
  endBody: "That's every post, from newest to oldest.",
  endBodyMore: "Those are the newest posts. Check back soon for more.",
};

type View = "posts" | "grid";

const VIEWS = [
  { id: "posts", label: "One at a Time", Icon: Square },
  { id: "grid", label: "Grid", Icon: Grid3x3 },
] as const;

function CategoryCircle({ label, slug, pressed, onClick }: { label: string; slug: string | null; pressed: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick} className="group w-[108px] flex flex-col items-center gap-2 cursor-pointer">
      <span
        className={`w-[72px] h-[72px] rounded-full flex items-center justify-center border-2 transition-colors ${
          pressed ? "bg-[#2c4a34] border-[#2c4a34] text-[#faf6e9]" : "bg-white border-[#9ca889] text-[#2c4a34] group-hover:bg-[#e8ebe6]"
        }`}
      >
        <CategoryIcon slug={slug} className="w-7 h-7" strokeWidth={1.5} />
      </span>
      <span className={`font-body text-[16px] text-center leading-tight text-brown ${pressed ? "font-bold underline underline-offset-4" : ""}`}>{label}</span>
    </button>
  );
}

/** The feed itself: category circles, a one-at-a-time or grid view, and the posts. */
export default function LocalFeed({ posts, hasMore = false, now }: { posts: FeedPost[]; hasMore?: boolean; now: number }) {
  const [category, setCategory] = useState<string | null>(null);
  const [view, setView] = useState<View>("posts");
  // The post tapped in the grid, to scroll to once the one-at-a-time view is on the page.
  const opening = useRef<string | null>(null);

  const shown = postsInCategory(posts, category);

  useEffect(() => {
    if (view !== "posts" || !opening.current) return;
    const post = document.getElementById(opening.current);
    opening.current = null;
    post?.scrollIntoView({ block: "start", behavior: "instant" });
    post?.querySelector("a")?.focus({ preventScroll: true });
  }, [view]);

  function openPost(id: string) {
    opening.current = id;
    setView("posts");
  }

  return (
    <main className="bg-cream-warm">
      <PageTop title={COPY.heading} intro={COPY.intro}>
        {posts.some((p) => p.sample) && (
          <p className="max-w-[640px] rounded-[20px] bg-[#e8ebe6] px-5 py-4 font-body text-[17px] leading-[1.5] text-brown">{COPY.sampleNotice}</p>
        )}
      </PageTop>
      <div className="max-w-[900px] mx-auto w-full pb-14 md:pb-20">
        <ul
          aria-label="Show one type of business"
          className="flex gap-2 overflow-x-auto px-5 pb-5 [scrollbar-width:thin]"
        >
          <li className="flex-shrink-0">
            <CategoryCircle label="Everything" slug={null} pressed={category === null} onClick={() => setCategory(null)} />
          </li>
          {feedCategories(posts).map((c) => (
            <li key={c.slug} className="flex-shrink-0">
              <CategoryCircle label={c.name} slug={c.slug} pressed={category === c.slug} onClick={() => setCategory(c.slug)} />
            </li>
          ))}
        </ul>

        <div className="border-y border-[#dbe0d9] flex justify-center gap-8 mb-0 sm:mb-6">
          {VIEWS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={`flex items-center gap-2 py-3 font-display font-bold text-[18px] border-b-2 cursor-pointer ${
                view === id ? "border-[#2c4a34] text-[#253022]" : "border-transparent text-[#596155] hover:text-[#253022]"
              }`}
            >
              <Icon aria-hidden="true" size={20} />
              {label}
            </button>
          ))}
        </div>

        <p role="status" className="sr-only">
          {`Showing ${shown.length} ${shown.length === 1 ? "post" : "posts"}`}
        </p>

        {view === "posts" ? (
          <div className="max-w-[500px] mx-auto flex flex-col gap-4 sm:gap-7">
            {shown.map((post, i) => (
              <PostCard key={post.id} post={post} now={now} eager={i === 0} />
            ))}
          </div>
        ) : (
          <ul className="grid grid-cols-3 gap-[3px] sm:gap-2 sm:px-5">
            {shown.map((post) => (
              <li key={post.id}>
                <button
                  type="button"
                  onClick={() => openPost(post.id)}
                  aria-label={`Open the post by ${post.author.name}`}
                  className="relative block w-full aspect-[4/5] bg-[#d9d4cc] cursor-pointer hover:opacity-90 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-[#2c4a34]"
                >
                  <Image src={post.photos[0].url} alt="" fill sizes="(min-width: 900px) 280px, 33vw" className="object-cover" />
                  {/* Always shown, not on hover: phones have no hover. */}
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#151814]/90 via-[#151814]/65 to-transparent px-2 sm:px-3 pt-8 pb-2 sm:pb-3 text-left">
                    <span className="line-clamp-2 break-words font-display font-bold text-[16px] sm:text-[19px] leading-tight text-white">{post.author.name}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="text-center px-5 pt-10">
          <p className="font-display font-bold text-[22px] md:text-[24px] text-brown">{COPY.end}</p>
          <p className="font-body text-[19px] text-brown mt-2">{hasMore ? COPY.endBodyMore : COPY.endBody}</p>
        </div>
      </div>
    </main>
  );
}
