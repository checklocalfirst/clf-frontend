"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import Banner from "@/components/admin/look/Banner";
import { Cover, Meter } from "@/components/admin/look/cards";
import { bannerPanel, bannerText, lookText, lookTitle, whiteCard } from "@/components/admin/look/styles";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { coverOf, formatDay, formatLongDay, listPosts, todayInReno, type SocialBusiness } from "@/lib/team/socialPlanner";
import { listStories, logStory, removeStory, reshareTurns, storiesByDay, STORIES_MIN, STORIES_USUAL_MAX, storyGoal, type ReshareTurn, type SocialStory, type StoryKind } from "@/lib/team/stories";
import { useApiResource } from "@/lib/useApiResource";
import { linkClass, LoadError, PLANNER_PATH, PlannerHeader, plannerHref, secondaryButton, Thumb } from "./shared";

const TURNS_SHOWN = 10;

/** Only letters and numbers count, so "brucatos" finds "Brucato's". */
const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "");

/** Today's stories: whose posts to reshare, our own posts to share, and the count. */
export default function PlannerStories({ month, businesses, businessesError, reloadBusinesses }: { month: string; businesses: SocialBusiness[] | null; businessesError: string | null; reloadBusinesses: () => void }) {
  const today = todayInReno();
  const token = useToken();
  const toast = useToast();
  const { data: stories, error, refetch } = useApiResource(listStories, [today]);
  const posts = useApiResource((signedIn) => listPosts(signedIn, today, today), [today]);
  const [saving, setSaving] = useState(false);
  const [all, setAll] = useState(false);
  const [place, setPlace] = useState("");
  const [search, setSearch] = useState("");

  async function change(action: (signedIn: string) => Promise<void>) {
    if (!token || saving) return;
    setSaving(true);
    try {
      await action(token);
      refetch();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "That didn't save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  const done = stories?.filter(({ story_date }) => story_date === today) ?? [];
  const header = (
    <div className="flex flex-col gap-6">
      <PlannerHeader month={month} view="stories" newPostHref={`${PLANNER_PATH}?new=${today}&month=${month}`} />
      <Banner eyebrow={formatLongDay(today)} title="Today's Stories" script="Say hi to the neighbors." photos={["/membership/mane-collective-chair.jpg"]} focus="50% 12%" compact>
        <p className={bannerText}>
          {STORIES_MIN} to {STORIES_USUAL_MAX} stories go up every day, and more is fine. Most of them reshare our members&apos; own posts.
          Instagram only lets us do that in its app, so share them on your phone and tick them off here.
        </p>
        {stories && (
          <section aria-label="How today is going" className={`${bannerPanel} md:flex-row md:items-center md:gap-10`}>
            <div role="status" className="flex flex-1 flex-col gap-2">
              <Meter target={STORIES_MIN} count={done.length} text={`${done.length} ${done.length === 1 ? "story" : "stories"} today`} note={storyGoal(done.length)} />
            </div>
            <dl className="flex sm:gap-1">
              {storiesByDay(stories, today).map(({ day, count }) => (
                <div key={day} className={`flex flex-1 flex-col-reverse md:min-w-[42px] items-center rounded-[10px] px-1 py-1 ${day === today ? "bg-white/15" : ""}`}>
                  <dt className="font-body text-[11px] text-[#cfdcc6]">{formatDay(day).slice(0, 3)}</dt>
                  <dd className={`font-body font-bold text-[18px] ${count > 0 ? "text-[#f3d9a4]" : "text-[#cfdcc6]"}`}>{count}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </Banner>
    </div>
  );
  if (!stories || !businesses) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        {error || businessesError ? (
          <LoadError
            message={error ?? businessesError ?? ""}
            retry={() => {
              refetch();
              reloadBusinesses();
            }}
          />
        ) : (
          <p className={lookText}>Loading…</p>
        )}
      </div>
    );
  }

  const nameOf = new Map(businesses.map(({ id, name }) => [id, name.trim()]));
  // Stories are part of Premium: Basic members' posts are never reshared.
  const premium = businesses.filter((business) => business.premium);
  const turns = reshareTurns(premium, stories, today);
  const wanted = plain(search);
  const found = wanted ? turns.filter(({ business, handle }) => plain(business.name).includes(wanted) || plain(handle ?? "").includes(wanted)) : null;
  const ourPosts = posts.data?.filter((post) => post.post_date === today && post.format !== "story" && post.platforms.includes("instagram")) ?? [];
  const otherPosts = done.filter(({ kind, post_id }) => kind === "own_post" && !ourPosts.some(({ id }) => id === post_id));
  const outAndAbout = done.filter(({ kind }) => kind === "out_and_about");

  /** A tick that records a story, or takes it back. */
  const tick = (kind: StoryKind, name: string, about: { business_id?: number; post_id?: number }, matches: (story: SocialStory) => boolean) => {
    const story = done.find((candidate) => candidate.kind === kind && matches(candidate));
    return (
      <label className={`flex w-fit cursor-pointer items-center gap-2 rounded-full border-2 px-4 py-2 font-body font-semibold text-[13px] ${story ? "border-[#2c4a34] bg-[#dfe8d8] text-[#253022]" : "border-[#9ca889] bg-white text-[#2c4a34]"}`}>
        <input
          type="checkbox"
          checked={!!story}
          disabled={saving}
          onChange={() => change((signedIn) => (story ? removeStory(signedIn, story.id) : logStory(signedIn, { kind, ...about })))}
          aria-label={`${name}: on our story today`}
          className="size-4 accent-[#2c4a34]"
        />
        {story ? "On our story" : "Shared it"}
      </label>
    );
  };

  /** Someone to reshare: their photo, when they were last on our story, and the tick. */
  const turnCard = ({ business, handle, last }: ReshareTurn) => {
    const photo = business.photos.find(({ type }) => type === "listing") ?? business.photos[0];
    return (
      <li key={business.id} className={`${whiteCard} flex flex-col overflow-hidden`}>
        <span className="relative block aspect-[4/3] bg-[#fdf3da]">{photo && <Cover url={photo.thumb} sizes="(min-width: 1280px) 17vw, (min-width: 640px) 33vw, 100vw" />}</span>
        <div className="flex flex-1 flex-col gap-1 p-4 font-body">
          <span className="font-semibold text-[16px] leading-tight text-[#253022]">{business.name}</span>
          {handle ? (
            <a href={`https://www.instagram.com/${handle}/`} target="_blank" rel="noopener noreferrer" className={`${linkClass} w-fit break-all text-[14px]`}>
              @{handle}
            </a>
          ) : (
            <span className="text-[13px] text-[#596155]">No Instagram link on their listing</span>
          )}
          <span className="pb-3 text-[13px] text-[#596155]">{last ? `Last on our story ${formatDay(last)}.` : "No story counted here yet."}</span>
          <div className="mt-auto">{tick("reshare", business.name.trim(), { business_id: business.id }, (story) => story.business_id === business.id)}</div>
        </div>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-11">
      {header}

      <section aria-labelledby="stories-ours" className="flex flex-col gap-3">
        <h3 id="stories-ours" className={lookTitle}>
          1. Our Own Posts
        </h3>
        {posts.error && !posts.data && <LoadError message={posts.error} retry={posts.refetch} />}
        {posts.data && ourPosts.length === 0 && (
          <p className={lookText}>
            Nothing is planned for today.{" "}
            <Link href={plannerHref(month, "calendar")} className={linkClass}>
              See the calendar
            </Link>
          </p>
        )}
        <ul className="flex flex-col gap-2">
          {ourPosts.map((post) => (
            <Row key={post.id} thumb={coverOf(post) ?? undefined} title={post.title} note={post.status === "posted" ? "It's up. Share it to our story." : "Share it to our story once it's up."}>
              {tick("own_post", post.title, { post_id: post.id }, (story) => story.post_id === post.id)}
            </Row>
          ))}
          {otherPosts.map(({ id }) => (
            <li key={id} className="flex flex-wrap gap-3 font-body text-[14px] text-[#423926]">
              Another post of ours
              <button type="button" disabled={saving} onClick={() => change((signedIn) => removeStory(signedIn, id))} aria-label="Remove another post of ours" className={`${linkClass} cursor-pointer`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-3">
          <p className={lookText}>Reposted an older post of ours, or one that isn&apos;t in the planner?</p>
          <button type="button" disabled={saving} onClick={() => change((signedIn) => logStory(signedIn, { kind: "own_post" }))} className={secondaryButton}>
            Count our post
          </button>
        </div>
      </section>

      <section aria-labelledby="stories-reshare" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 id="stories-reshare" className={lookTitle}>
            2. Reshare Our Premium Members
          </h3>
          <p className={lookText}>
            Whoever has waited longest is first. Open their page, and if they posted something good lately, share it to our story,
            tag them and add a few words. Nothing worth sharing? Skip to the next one.
          </p>
        </div>
        <label className="flex max-w-[360px] flex-col gap-1 font-body font-semibold text-[13px] text-[#423926]">
          Find a business
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className="h-[52px] rounded-full border border-[#9ca889] bg-white px-5 font-normal text-[14px]" />
        </label>
        {found?.length === 0 && <p className={lookText}>No Premium member has that name. Check the spelling, or try part of the name.</p>}
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3 xl:grid-cols-5">{(found ?? (all ? turns : turns.slice(0, TURNS_SHOWN))).map(turnCard)}</ul>
        {!found && turns.length > TURNS_SHOWN && (
          <button type="button" onClick={() => setAll((value) => !value)} className={`${linkClass} w-fit cursor-pointer font-body text-[14px]`}>
            {all ? "Show fewer" : `Show all ${turns.length}`}
          </button>
        )}
      </section>

      <section aria-labelledby="stories-out" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 id="stories-out" className={lookTitle}>
            3. Out and About
          </h3>
          <p className={lookText}>
            Stopping by a Premium member&apos;s shop anyway? Film a few seconds of it. “I needed laundry detergent, so I came to The Waste Less Shop”
            is all it takes.
          </p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void change(async (signedIn) => {
              await logStory(signedIn, { kind: "out_and_about", ...(place ? { business_id: Number(place) } : {}) });
              setPlace("");
            });
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <label className="flex flex-col gap-1 font-body font-semibold text-[13px] text-[#423926]">
            Where were you?
            <select value={place} onChange={(event) => setPlace(event.target.value)} className="h-[52px] w-[340px] max-w-full rounded-full border border-[#9ca889] bg-white px-5 font-normal text-[14px]">
              <option value="">Somewhere else in Reno</option>
              {[...premium]
                .sort((a, b) => a.name.trim().localeCompare(b.name.trim()))
                .map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name.trim()}
                  </option>
                ))}
            </select>
          </label>
          <button type="submit" disabled={saving} className={secondaryButton}>
            Count this story
          </button>
        </form>
        <ul className="flex flex-col gap-1 font-body text-[14px] text-[#423926]">
          {outAndAbout.map(({ id, business_id }) => {
            const where = (business_id && nameOf.get(business_id)) || "Somewhere else in Reno";
            return (
              <li key={id} className="flex flex-wrap gap-3">
                {where}
                <button type="button" disabled={saving} onClick={() => change((signedIn) => removeStory(signedIn, id))} aria-label={`Remove the story from ${where}`} className={`${linkClass} cursor-pointer`}>
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Row({ thumb, title, note, children }: { thumb: string | undefined; title: string; note: string; children: ReactNode }) {
  return (
    <li className={`${whiteCard} flex flex-wrap items-center gap-4 p-4`}>
      <Thumb url={thumb} size={76} />
      <div className="flex min-w-[160px] flex-1 flex-col">
        <span className="font-body font-semibold text-[16px] text-[#253022]">{title}</span>
        <span className="font-body text-[13px] text-[#596155]">{note}</span>
      </div>
      <div className="flex flex-wrap items-center gap-4">{children}</div>
    </li>
  );
}
