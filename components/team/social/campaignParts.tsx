"use client";

import Link from "next/link";
import { useState } from "react";
import { usePress, type Act } from "@/components/team/home/act";
import Banner from "@/components/admin/look/Banner";
import { PhotoCard } from "@/components/admin/look/cards";
import { lookText, pillCream, pillOutline } from "@/components/admin/look/styles";
import { useToast } from "@/components/dashboard/ToastProvider";
import { useToken } from "@/lib/auth";
import { addIdea, addToGoal, cardName, STRANDS, strandOf, type Campaign, type CampaignJobs } from "@/lib/team/campaigns";
import { coverOf, formatLongDay, formatShort, KIND_LABELS, STATUS_LABELS, todayInReno, type SocialPost } from "@/lib/team/socialPlanner";
import { PLANNER_PATH, timeLabel } from "./shared";

export const campaignHref = (id: number | "new", month: string, edit = false) => `${PLANNER_PATH}?view=campaign&campaign=${id}${edit ? "&edit=1" : ""}&month=${month}`;

/** Saves something, then loads what's on screen again. */
export function useAct(reload: () => void): Act {
  const token = useToken();
  const toast = useToast();
  return async (action, done) => {
    if (!token) return;
    await action(token);
    if (done) toast.success(done);
    reload();
  };
}

/** Up to three different pictures from a campaign's posts. */
export const campaignPhotos = (posts: readonly SocialPost[]): string[] => [...new Set(posts.flatMap((post) => coverOf(post) ?? []))].slice(0, 3);

/** First names of who has a job for each post. */
export function makersOf(jobs: CampaignJobs | null): Map<number, string[]> {
  const makers = new Map<number, string[]>();
  for (const { name, todos } of jobs?.people ?? []) {
    for (const { posts } of todos) for (const { id } of posts) if (!makers.get(id)?.includes(name)) makers.set(id, [...(makers.get(id) ?? []), name]);
  }
  return makers;
}

/** "January 3 to 29", "January 28 to February 9", or that it has no days yet. */
export function campaignDays({ starts_on, ends_on }: Pick<Campaign, "starts_on" | "ends_on">): string {
  if (!starts_on || !ends_on) return "No dates yet";
  const [first, last] = [starts_on, ends_on].map((day) => formatLongDay(day).split(", ")[1]);
  return `${first} to ${starts_on.slice(0, 7) === ends_on.slice(0, 7) ? Number(ends_on.slice(8)) : last}`;
}

/** The day and date, big, over that day's posts. */
export function DayHead({ day }: { day: string }) {
  const today = day === todayInReno();
  return (
    <div className={`flex flex-col items-center font-body text-[#253022] ${today ? "rounded-[14px] bg-[#e3ecdc] py-1" : "py-1"}`}>
      <span className="font-semibold text-[16px]">{today ? "Today" : formatLongDay(day).split(",")[0]}</span>
      <span aria-hidden="true" className="font-bold text-[calc(36px*var(--bigger))] leading-none">
        {Number(day.slice(8))}
      </span>
      <span className="sr-only">{formatLongDay(day)}</span>
    </div>
  );
}

/** One post as a picture: its name across it, and when and who under it. */
export function PostCard({ post, makers = [], from = "" }: { post: SocialPost; makers?: readonly string[]; /** Where to come back to, such as `&view=campaign&campaign=3`. */ from?: string }) {
  const { label, tone } = STRANDS[strandOf(post)];
  const name = cardName(post);
  const business = post.business?.name.trim();
  const late = !!post.post_date && post.post_date < todayInReno() && post.status !== "posted";
  return (
    <Link href={`${PLANNER_PATH}?post=${post.id}${from}`} className="group flex flex-col gap-2 rounded-[18px]">
      <span className="transition-transform motion-safe:group-hover:-translate-y-1">
        <PhotoCard url={coverOf(post)} tone={tone} label={label === "Post" ? KIND_LABELS[post.kind] : label}>
          {name}
        </PhotoCard>
      </span>
      <span className="flex flex-col font-body text-[13px] leading-snug text-[#596155]">
        {business && business !== name && <span className="font-semibold text-[#253022]">{business}</span>}
        {post.post_date && <span>{timeLabel(post)}</span>}
        {makers.length > 0 && <span>{makers.join(" and ")}</span>}
        <span className={late || post.publish_problem ? "font-semibold text-[#a8552f]" : ""}>{post.publish_problem ? "Didn't go up" : late ? "Not marked posted" : STATUS_LABELS[post.status]}</span>
      </span>
    </Link>
  );
}

/** The banner: what the campaign is, our goals and how far along they are, and the buttons. */
export function CampaignBanner({ campaign, eyebrow, photos, compact, act, children }: { campaign: Campaign; eyebrow: string; photos: readonly string[]; compact?: boolean; act: Act; children?: React.ReactNode }) {
  const [tossing, setTossing] = useState(false);
  return (
    <Banner eyebrow={eyebrow} title={campaign.name} script={campaign.tagline} photos={photos} compact={compact}>
      {campaign.goals.length > 0 && <Goals campaign={campaign} act={act} />}
      <div className="flex flex-wrap gap-3">
        {children}
        {!compact && (
          <button type="button" aria-expanded={tossing} onClick={() => setTossing(!tossing)} className={pillOutline}>
            Toss In an Idea
          </button>
        )}
      </div>
      {tossing && <IdeaForm campaignId={campaign.id} act={act} onDone={() => setTossing(false)} onGreen />}
    </Banner>
  );
}

function Goals({ campaign, act }: { campaign: Campaign; act: Act }) {
  const { busy, press } = usePress(act);
  return (
    <div className="flex flex-col gap-4 rounded-[18px] bg-white/8 px-5 py-4">
      <h3 className="font-body font-semibold text-[16px]">Our Goals for This Campaign</h3>
      <ul className="grid grid-cols-1 gap-x-7 gap-y-5 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        {campaign.goals.map((goal, i) => (
          <li key={i} className="flex flex-col gap-2">
            <p className="font-body text-[15px] leading-tight">
              <strong className="text-[calc(28px*var(--bigger))] leading-none">{goal.target.toLocaleString("en-US")}</strong> {goal.label}
            </p>
            <span aria-hidden="true" className="h-[6px] overflow-hidden rounded-full bg-white/20">
              <span className="block h-full rounded-full bg-[#f3d9a4]" style={{ width: `${Math.min(100, (goal.count / goal.target) * 100)}%` }} />
            </span>
            <p className="flex flex-wrap items-center gap-x-3 font-body text-[13px] text-[#cfdcc6]">
              {goal.count >= goal.target ? `${goal.count} so far. We did it!` : `${goal.count} so far`}
              {goal.kind === "other" && (
                <button type="button" disabled={busy} aria-label={`Add one: ${goal.label}`} onClick={() => press((token) => addToGoal(token, campaign, i))} className="cursor-pointer rounded-full border border-[#faf6e9]/50 px-3 font-semibold text-[#faf6e9] hover:border-[#faf6e9] disabled:opacity-60">
                  Add one
                </button>
              )}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function IdeaForm({ campaignId, act, onDone, onGreen = false }: { campaignId: number; act: Act; onDone?: () => void; onGreen?: boolean }) {
  const { busy, press } = usePress(act);
  const [idea, setIdea] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void press(async (token) => {
          await addIdea(token, campaignId, idea.trim());
          setIdea("");
          onDone?.();
        }, "It's in the Idea Jar.");
      }}
      className="flex flex-col gap-3 sm:flex-row"
    >
      <input
        aria-label="Your idea"
        placeholder="Toss in an idea, half-baked is fine"
        required
        maxLength={500}
        value={idea}
        onChange={(e) => setIdea(e.target.value)}
        className={`min-w-0 flex-1 rounded-full bg-white px-5 py-3 font-body text-[15px] text-[#423926] outline-none focus:ring-2 focus:ring-[#9ca889] ${onGreen ? "" : "border border-[#dbe0d9]"}`}
      />
      <button type="submit" disabled={busy || !idea.trim()} className={onGreen ? pillCream : "cursor-pointer rounded-full bg-[#2c4a34] px-6 py-3 font-body text-[16px] font-semibold text-white hover:bg-[#253022] disabled:cursor-not-allowed disabled:opacity-60"}>
        Add It
      </button>
    </form>
  );
}

export const weekName = (sunday: string, saturday: string) => `${formatShort(sunday)} to ${formatShort(saturday)}`;
export const Loading = () => <p className={lookText}>Loading…</p>;
