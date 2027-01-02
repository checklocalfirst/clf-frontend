"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import Banner from "@/components/admin/look/Banner";
import { bannerText, lookTitle } from "@/components/admin/look/styles";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import { useAuth, useToken } from "@/lib/auth";
import { formatTime12h } from "@/lib/hours";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";
import { useApiResource } from "@/lib/useApiResource";
import { addDays, coverOf, formatLabel, formatDay, gridPosts, listPosts, moveOnGrid, STATUS_LABELS, stuckBecause, todayInReno, type SocialPost } from "@/lib/team/socialPlanner";
import ImportPastPosts from "./ImportPastPosts";
import { linkClass, LoadError, PLANNER_PATH, PlannerHeader, primaryButton, secondaryButton, STATUS_COLORS, StatusPill } from "./shared";

// Two years back, for posts brought in from Instagram.
const DAYS_BACK = 730;
const DAYS_AHEAD = 118;
/** How many of the posts already up show at first, and how many more each time. */
const PAST_SHOWN = 30;

/** How our Instagram profile will look: the planned posts as picture tiles that can trade places. */
export default function PlannerGrid({ month }: { month: string }) {
  const today = todayInReno();
  const { data, loading, error, refetch } = useApiResource((token) => listPosts(token, addDays(today, -DAYS_BACK), addDays(today, DAYS_AHEAD)), [today]);
  const posts = data && gridPosts(data);

  const intro = (
    <div className="flex flex-col gap-4">
      <Banner title="How Our Instagram Will Look" script="Make it pretty." compact>
        <p className={bannerText}>
          Newest is on top. Drag a picture onto another and they trade places, days included. Or tap one, then the other.
          Nothing changes until you save.
        </p>
      </Banner>
      {data && <ImportPastPosts posts={data} onDone={refetch} />}
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <PlannerHeader month={month} view="grid" newPostHref={`${PLANNER_PATH}?new=${today}&view=grid&month=${month}`} />
      {!posts?.length && intro}
      {error && <LoadError message={error} retry={refetch} />}
      {!posts && loading && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
      {posts?.length === 0 && <p className="font-body text-[14px] text-[#596155]">No Instagram posts planned yet. Plan one and it shows up here.</p>}
      {posts && posts.length > 0 && (
        // Newer posts from the API start the arranging again from what's saved.
        <Board key={posts.map(({ id, version }) => `${id}.${version}`).join()} posts={posts} today={today} month={month} loading={loading} reload={refetch} intro={intro} />
      )}
    </div>
  );
}

/** The day and time a place on the grid goes up. */
const placeLabel = ({ post_date, post_time }: SocialPost) =>
  post_date ? `${formatDay(post_date)}${post_time ? `, ${formatTime12h(post_time)}` : ""}` : "No day yet";

const nameOf = (post: SocialPost) => post.business?.name.trim() ?? post.title;

function Board({ posts, today, month, loading, reload, intro }: { posts: SocialPost[]; today: string; month: string; loading: boolean; reload: () => void; /** Above the grid on a phone, beside it on a computer. */ intro: ReactNode }) {
  const { user } = useAuth();
  const isAdmin = user?.accountType === "admin";
  const token = useToken();
  const toast = useToast();
  // Places keep their day and time (`posts`, as saved); `shown[i]` is the post now in place i.
  const [shown, setShown] = useState(posts);
  const [picked, setPicked] = useState<number | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [showDays, setShowDays] = useState(true);
  const [pastShown, setPastShown] = useState(PAST_SHOWN);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const moved = shown.flatMap((post, i) => (post.id === posts[i].id ? [] : [{ post, place: posts[i] }]));
  const dirty = moved.length > 0;
  const busy = saving || loading;
  // Posts already up are last, and there can be a couple of years of them.
  const past = posts.findIndex(({ post_date }) => post_date && post_date < today);
  const visible = past < 0 ? posts.length : past + pastShown;
  const canMove = (index: number) => !busy && !stuckBecause(shown[index], today);

  // Closing the tab or reloading with an unsaved order asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function trade(a: number, b: number) {
    setPicked(null);
    if (a === b || !canMove(a) || !canMove(b)) return;
    setShown((now) => now.map((post, i) => (i === a ? now[b] : i === b ? now[a] : post)));
  }

  function pick(index: number) {
    if (picked === index) setPicked(null);
    else if (picked !== null && canMove(picked) && canMove(index)) trade(picked, index);
    else setPicked(index);
  }

  function undo() {
    setShown(posts);
    setPicked(null);
    setError(null);
  }

  async function save() {
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      await moveOnGrid(token, moved.map(({ post, place }) => ({ id: post.id, version: post.version, takes: place.id })));
      toast.success("New order saved. The calendar has the new days.");
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "The new order didn't save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  const pickedPost = picked === null ? null : shown[picked];
  const stuck = pickedPost && stuckBecause(pickedPost, today);

  return (
    <div className="flex flex-col lg:flex-row lg:items-start gap-6">
      <div className="order-1 lg:order-none w-full max-w-[640px] flex flex-col gap-3">
        <label className="flex items-center gap-2 w-fit font-body text-[14px] text-[#423926] cursor-pointer">
          <input type="checkbox" checked={showDays} onChange={(e) => setShowDays(e.target.checked)} className="accent-[#2c4a34] w-4 h-4" />
          Show days
        </label>
        <div className="overflow-hidden rounded-[28px] border border-[#ece5d6] bg-white">
          <div className="flex items-center gap-3 px-4 py-3">
            <Image src="/logo-badge.svg" alt="" width={40} height={40} className="w-10 h-10 rounded-full object-cover" />
            <span className="font-body font-semibold text-[15px] text-[#151814]">checklocalfirstreno</span>
          </div>
          <ul aria-label="Instagram grid, newest first" className="grid grid-cols-3 gap-[2px]">
            {shown.slice(0, visible).map((post, i) => {
              const place = posts[i];
              const movable = canMove(i);
              const cover = coverOf(post);
              return (
                <li key={post.id}>
                  {/* Not a <button>: Firefox won't drag one. */}
                  <div
                    role="button"
                    tabIndex={0}
                    aria-pressed={picked === i}
                    aria-label={`${nameOf(post)}, ${placeLabel(place)}, ${STATUS_LABELS[post.status]}${stuckBecause(post, today) ? ", stays put" : ""}`}
                    draggable={movable}
                    onClick={() => pick(i)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" && e.key !== " ") return;
                      e.preventDefault();
                      pick(i);
                    }}
                    onDragStart={(e) => {
                      // Firefox only starts a drag that carries something.
                      e.dataTransfer.setData("text/plain", nameOf(post));
                      e.dataTransfer.effectAllowed = "move";
                      setPicked(null);
                      setDragged(i);
                    }}
                    onDragEnd={() => {
                      setDragged(null);
                      setOver(null);
                    }}
                    onDragOver={(e) => {
                      if (dragged === null || !movable) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (over !== i) setOver(i);
                    }}
                    onDragLeave={() => setOver((now) => (now === i ? null : now))}
                    onDrop={(e) => {
                      if (dragged === null) return;
                      e.preventDefault();
                      trade(dragged, i);
                      setDragged(null);
                      setOver(null);
                    }}
                    className={`relative aspect-[3/4] overflow-hidden bg-[#d9d4cc] select-none focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-[#2c4a34] ${
                      movable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
                    } ${dragged === i ? "opacity-40" : ""}`}
                  >
                    {cover ? (
                      <Image
                        src={cover}
                        alt=""
                        fill
                        sizes="(min-width: 700px) 320px, 33vw"
                        unoptimized={skipsImageOptimiser(cover)}
                        className="object-cover pointer-events-none"
                      />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center p-2 pb-10 text-center font-display font-bold text-[13px] leading-tight text-[#423926]">
                        <span className="line-clamp-4">{post.title}</span>
                      </span>
                    )}
                    {(post.format === "reel" || post.photos.length > 1 || (post.cover_url && post.format === "carousel")) && (
                      <span className="absolute top-1 right-1 rounded-full bg-black/60 px-2 py-[1px] font-body text-[10px] text-white">
                        {post.format === "reel" ? formatLabel(post).replace(" (video)", "") : post.cover_url ? "Album" : `1 of ${post.photos.length}`}
                      </span>
                    )}
                    {showDays && (
                      <span className={`absolute inset-x-1 bottom-1 rounded-[6px] px-1 py-[2px] text-center font-body text-[11px] leading-tight ${STATUS_COLORS[post.status]}`}>
                        <span className="block font-semibold">{place.post_date ? formatDay(place.post_date) : "No day yet"}</span>
                        {STATUS_LABELS[post.status]}
                      </span>
                    )}
                    {(picked === i || over === i) && dragged !== i && (
                      <span aria-hidden="true" className="absolute inset-0 border-4 border-[#2c4a34] bg-[#2c4a34]/15 pointer-events-none" />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        {visible < posts.length && (
          <button type="button" onClick={() => setPastShown(pastShown + PAST_SHOWN)} className={secondaryButton}>
            Show older posts
          </button>
        )}
        <p className="font-body text-[13px] text-[#596155]">Stories aren&apos;t on the grid. Posts already on Instagram stay put.</p>
      </div>

      {/* One column on a computer. On a phone, its two halves go above and below the grid. */}
      <div className="contents lg:sticky lg:top-4 lg:flex lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-5">
        {intro}
      {/* On a phone this stays at the bottom of the screen, and only while there's something in it. */}
      <div
        className={`${pickedPost || dirty ? "flex" : "hidden lg:flex"} sticky lg:static order-2 lg:order-none bottom-3 z-10 min-w-0 flex-col gap-4 rounded-[18px] border border-[#ece5d6] bg-white p-4 lg:p-5 shadow-lg lg:shadow-none max-h-[50vh] lg:max-h-none overflow-y-auto`}
      >
        {pickedPost && picked !== null ? (
          <div className="flex flex-col gap-1" role="status">
            <span className="font-display font-bold text-[16px] text-[#423926]">{pickedPost.title}</span>
            <span className="flex flex-wrap items-center gap-2 font-body text-[13px] text-[#596155]">
              {placeLabel(posts[picked])} · {formatLabel(pickedPost)} <StatusPill status={pickedPost.status} />
            </span>
            <span className="font-body text-[14px] text-[#423926]">{stuck ? `This one stays put. ${stuck}` : "Now tap the picture it should trade places with."}</span>
            {!dirty && (
              <Link href={`${PLANNER_PATH}?post=${pickedPost.id}&view=grid&month=${month}`} className={`${linkClass} font-body text-[14px] w-fit`}>
                Open this post
              </Link>
            )}
          </div>
        ) : (
          !dirty && <p className="font-body text-[14px] text-[#596155]">Tap a picture to see its details or open it.</p>
        )}

        {dirty && (
          <div className="flex flex-col gap-3">
            <h3 className={lookTitle}>New Order, Not Saved Yet</h3>
            <ul className="flex flex-col gap-2">
              {moved.map(({ post, place }) => (
                <li key={post.id} className="font-body text-[13px] leading-snug text-[#596155]">
                  <span className="font-semibold text-[#423926]">{nameOf(post)}</span>
                  <span className="block">{moveNote(post, place, isAdmin)}</span>
                </li>
              ))}
            </ul>
            {error && (
              <p role="alert" className="font-body text-[14px] text-red-700">
                {error}{" "}
                <button
                  type="button"
                  onClick={() => {
                    undo();
                    reload();
                  }}
                  className={`${linkClass} cursor-pointer`}
                >
                  Load the newest version
                </button>
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={save} disabled={busy} className={primaryButton}>
                {saving ? "Saving…" : "Save new order"}
              </button>
              <button type="button" onClick={undo} disabled={busy} className={secondaryButton}>
                Undo
              </button>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}

/** What saving does to one post, in words. The API applies the same rules. */
function moveNote(post: SocialPost, place: SocialPost, isAdmin: boolean): string {
  if (!post.post_date && !place.post_date) return "Trades places with another idea.";
  const days = `${placeLabel(post)} → ${placeLabel(place)}`;
  if (!place.post_date && post.status !== "draft") return `${days}. Goes back to a draft, because it won't have a day.`;
  if (post.status === "approved" && !isAdmin) return `${days}. Tessa will need to approve it again.`;
  return days;
}
