"use client";

import Link from "next/link";
import { useState } from "react";
import Banner from "@/components/admin/look/Banner";
import { Cover, Label } from "@/components/admin/look/cards";
import { dashedCard, lookText, lookTitle, pillCream, pillPrimary, pillSecondary, TONES } from "@/components/admin/look/styles";
import { usePress, type Act } from "@/components/team/home/act";
import { useAuth } from "@/lib/auth";
import { campaignWeeks, cardName, currentCampaign, getCampaignJobs, listCampaignPosts, listCampaigns, monthSundays, onShelf, openDays, postsOn, STRANDS, strandOf, sundayOf, type Campaign, type Strand } from "@/lib/team/campaigns";
import { addDays, addMonths, coverOf, DAYS_AHEAD, formatDay, formatLongDay, formatMonth, listPosts, placePost, standardSlot, todayInReno, type SocialBusiness, type SocialPost } from "@/lib/team/socialPlanner";
import { useApiResource } from "@/lib/useApiResource";
import { CampaignBanner, campaignDays, campaignHref, campaignPhotos, DayHead, Loading, makersOf, PostCard, useAct, weekName } from "./campaignParts";
import { linkClass, LoadError, PLANNER_PATH, PlannerHeader, plannerHref, Thumb } from "./shared";

const weekDaysFrom = (sunday: string) => Array.from({ length: 7 }, (_, i) => addDays(sunday, i));

/** The planner's front page: the campaign we're on, the week and month as pictures, the evergreen shelf, and what's coming up. */
export default function CampaignsHome({ month, businesses }: { month: string; /** In the order they're due a feature. */ businesses: SocialBusiness[] | null }) {
  const { user } = useAuth();
  const today = todayInReno();
  const thisWeek = sundayOf(today);
  const sundays = monthSundays(month);
  const campaigns = useApiResource(listCampaigns);
  // Both always include every post with no day, which is where the shelf comes from.
  const soon = useApiResource((token) => listPosts(token, thisWeek, addDays(thisWeek, DAYS_AHEAD)), [thisWeek]);
  const monthPosts = useApiResource((token) => listPosts(token, sundays[0], addDays(sundays[sundays.length - 1], 6)), [month]);
  const campaign = campaigns.data ? currentCampaign(campaigns.data, today) : null;
  const campaignId = campaign?.id ?? 0;
  const inCampaign = useApiResource(async (token) => (campaignId ? listCampaignPosts(token, campaignId) : []), [campaignId]);
  const jobs = useApiResource(async (token) => (campaignId ? getCampaignJobs(token, campaignId) : null), [campaignId]);
  const [movedTo, setMovedTo] = useState<string | null>(null);

  const act = useAct(() => {
    campaigns.refetch();
    soon.refetch();
    monthPosts.refetch();
    inCampaign.refetch();
  });

  const error = (campaigns.error && !campaigns.data && campaigns) || (soon.error && !soon.data && soon) || null;
  const makers = makersOf(jobs.data);
  const themes = new Map(campaigns.data?.flatMap((each) => campaignWeeks(each).map(({ sunday, theme }, i) => [sunday, { number: i + 1, theme }] as const)).reverse());
  // A campaign that starts next week is what everyone is getting ready for.
  const firstWeek = campaign?.starts_on && campaign.starts_on > today ? sundayOf(campaign.starts_on) : null;
  const week = movedTo ?? (firstWeek === addDays(thisWeek, 7) ? firstWeek : thisWeek);
  const posts = soon.data;
  const next = businesses?.find((business) => business.premium && (business.last_featured ?? "") < today);
  const dropIn = { posts: posts ?? [], next, act };
  const waiting = posts?.filter(({ status }) => status === "ready").length ?? 0;
  const stuck = posts?.filter(({ publish_problem }) => publish_problem).length ?? 0;
  const later = campaigns.data?.filter((each) => each !== campaign && (!each.ends_on || each.ends_on >= today)) ?? [];
  const past = campaigns.data?.filter(({ ends_on }) => ends_on && ends_on < today).reverse() ?? [];

  return (
    <div className="flex flex-col gap-11">
      <div className="flex flex-col gap-6">
        <PlannerHeader month={month} view="campaigns" action={<Link href={campaignHref("new", month)} className={pillPrimary}>Start a Campaign</Link>} />
        {error && <LoadError message={error.error!} retry={error.refetch} />}
        {!campaigns.data && !campaigns.error && <Loading />}
        {(stuck > 0 || (waiting > 0 && user?.accountType === "admin")) && (
          <p className="rounded-[18px] bg-[#f9dca4] px-5 py-4 font-body text-[15px] text-[#423926]">
            {stuck > 0 && `${stuck} ${stuck === 1 ? "post" : "posts"} didn't go up. `}
            {waiting > 0 && user?.accountType === "admin" && `${waiting} ${waiting === 1 ? "post is" : "posts are"} ready for your OK. `}
            <Link href={plannerHref(month, "calendar")} className={`${linkClass} font-semibold`}>
              Take a look
            </Link>
          </p>
        )}
        {campaign && (
          <CampaignBanner campaign={campaign} eyebrow={`${campaign.starts_on! > today ? "Our next campaign" : "Our campaign right now"} · ${campaignDays(campaign)}`} photos={campaignPhotos(inCampaign.data ?? [])} act={act}>
            <Link href={campaignHref(campaign.id, month)} className={pillCream}>
              Open the Campaign
            </Link>
          </CampaignBanner>
        )}
        {campaigns.data && !campaign && (
          <Banner title="What's our next campaign?" eyebrow="Nothing planned right now" photos={campaignPhotos(monthPosts.data ?? [])}>
            <p className="max-w-[560px] font-body text-[15px]">Pick one idea for the month, choose the days, and say what we want people to do. Everyone can add to it from there.</p>
            <Link href={campaignHref("new", month)} className={`${pillCream} self-start`}>
              Start a Campaign
            </Link>
          </Banner>
        )}
      </div>

      {posts && (
        <section aria-labelledby="week-title" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 id="week-title" className={lookTitle}>
                {week === thisWeek ? "This Week" : week === firstWeek ? "The First Week" : week === addDays(thisWeek, 7) ? "Next Week" : weekName(week, addDays(week, 6))}
              </h3>
              {themes.get(week)?.theme && <p className={lookText}>{themes.get(week)!.theme}</p>}
            </div>
            <div className="flex gap-5 font-body text-[15px]">
              {week > thisWeek && (
                <button type="button" onClick={() => setMovedTo(addDays(week, -7))} className={`${linkClass} cursor-pointer`}>
                  ← Earlier
                </button>
              )}
              {addDays(week, 13) <= addDays(thisWeek, DAYS_AHEAD) && (
                <button type="button" onClick={() => setMovedTo(addDays(week, 7))} className={`${linkClass} cursor-pointer`}>
                  Later →
                </button>
              )}
            </div>
          </div>
          <Week key={week} sunday={week} today={today} month={month} makers={makers} dropIn={dropIn} />
        </section>
      )}

      <section aria-labelledby="month-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h3 id="month-title" className={lookTitle}>
            {formatMonth(month).split(" ")[0]} at a Glance
          </h3>
          <nav aria-label="Month" className="flex gap-5 font-body text-[15px]">
            {[-1, 1].map((step) => (
              <Link key={step} href={plannerHref(addMonths(month, step))} scroll={false} className={linkClass}>
                {step < 0 && "← "}
                {formatMonth(addMonths(month, step)).split(" ")[0]}
                {step > 0 && " →"}
              </Link>
            ))}
          </nav>
        </div>
        {monthPosts.error && !monthPosts.data && <LoadError message={monthPosts.error} retry={monthPosts.refetch} />}
        {!monthPosts.data && !monthPosts.error && <Loading />}
        {monthPosts.data && <MonthWall month={month} sundays={sundays} posts={monthPosts.data} themes={themes} today={today} dropIn={dropIn} />}
      </section>

      <div className="grid grid-cols-1 items-start gap-x-8 gap-y-11 xl:grid-cols-[1.25fr_1fr]">
        {posts && <Shelf posts={posts} today={today} act={act} />}
        {campaigns.data && (
          <section aria-labelledby="later-title" className="flex flex-col gap-4">
            <div>
              <h3 id="later-title" className={lookTitle}>
                Coming Up
              </h3>
              <p className={lookText}>Start the next one early and add to it as ideas come.</p>
            </div>
            <ul className="flex flex-col gap-3">
              {later.map((each) => (
                <li key={each.id}>
                  <CampaignRow campaign={each} month={month} />
                </li>
              ))}
              <li>
                <Link href={campaignHref("new", month)} className={`${dashedCard} flex items-center justify-between gap-4 px-5 py-4 font-body`}>
                  <span>
                    <span className="block font-semibold text-[16px] text-[#253022]">Start a New Campaign</span>
                    <span className="text-[14px] text-[#596155]">All it needs is a name. Dates and goals can come later.</span>
                  </span>
                  <span aria-hidden="true" className="text-[24px] text-[#2c4a34]">
                    +
                  </span>
                </Link>
              </li>
            </ul>
            {past.length > 0 && (
              <details>
                <summary className={`${linkClass} cursor-pointer font-body text-[15px]`}>Past campaigns ({past.length})</summary>
                <ul className="flex flex-col gap-3 pt-3">
                  {past.map((each) => (
                    <li key={each.id}>
                      <CampaignRow campaign={each} month={month} />
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function CampaignRow({ campaign, month }: { campaign: Campaign; month: string }) {
  const ideas = campaign.ideas.length;
  return (
    <Link href={campaignHref(campaign.id, month)} className="flex items-center justify-between gap-4 rounded-[18px] bg-[#f6e3d8] px-5 py-4 font-body hover:ring-2 hover:ring-[#a8552f]/50">
      <span>
        <span className="block font-semibold text-[16px] text-[#253022]">{campaign.name}</span>
        <span className="text-[14px] text-[#596155]">
          {campaignDays(campaign)}
          {ideas > 0 && ` · ${ideas} ${ideas === 1 ? "idea" : "ideas"}`}
        </span>
      </span>
      <span className="whitespace-nowrap font-semibold text-[15px] text-[#a8552f]">Build on It</span>
    </Link>
  );
}

interface DropIn {
  posts: SocialPost[];
  /** Whoever is due a spotlight next. */
  next: SocialBusiness | undefined;
  act: Act;
}

function Week({ sunday, today, month, makers, dropIn }: { sunday: string; today: string; month: string; makers: Map<number, string[]>; dropIn: DropIn }) {
  const [filling, setFilling] = useState<string | null>(null);
  return (
    <>
      <ul className="relative -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 pt-1 lg:mx-0 lg:grid lg:grid-cols-7 lg:overflow-visible lg:px-0">
        {weekDaysFrom(sunday).map((day) => {
          const planned = postsOn(dropIn.posts, day);
          return (
            <li key={day} className="flex w-[46%] flex-shrink-0 snap-start flex-col gap-3 sm:w-[30%] lg:w-auto">
              <DayHead day={day} />
              {planned.map((post) => (
                <PostCard key={post.id} post={post} makers={makers.get(post.id)} from={`&month=${month}`} />
              ))}
              {planned.length === 0 &&
                (day < today ? (
                  <span className="flex aspect-[4/5] items-center justify-center rounded-[18px] bg-[#f1ecdb] font-body text-[13px] text-[#596155]">Nothing went up</span>
                ) : (
                  <button
                    type="button"
                    aria-expanded={filling === day}
                    aria-label={`Fill ${formatLongDay(day)}`}
                    onClick={() => setFilling(filling === day ? null : day)}
                    className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-1 rounded-[18px] border-2 border-dashed border-[#6f8f66] bg-[#eaf1e4] p-3 text-center font-body font-semibold text-[15px] text-[#253022] hover:bg-[#dfead7]"
                  >
                    <span aria-hidden="true" className="text-[24px] leading-none">
                      +
                    </span>
                    Drop something in
                  </button>
                ))}
            </li>
          );
        })}
      </ul>
      {filling && <FillDay key={filling} day={filling} month={month} {...dropIn} onDone={() => setFilling(null)} />}
    </>
  );
}

/** What could go on an open day: something from the shelf, the next spotlight in line, or something new. */
function FillDay({ day, month, posts, next, act, onDone }: DropIn & { day: string; month: string; onDone: () => void }) {
  const { busy, press } = usePress(act);
  const shelf = onShelf(posts);
  const time = standardSlot(day).time;
  return (
    <section aria-label={`Fill ${formatLongDay(day)}`} className="flex flex-col gap-4 rounded-[20px] bg-[#e3ecdc] p-5">
      <div className="flex items-start justify-between gap-4">
        <h4 className="font-body font-bold text-[18px] text-[#253022]">What goes on {formatLongDay(day)}?</h4>
        <button type="button" onClick={onDone} className={`${linkClass} cursor-pointer font-body text-[14px]`}>
          Close
        </button>
      </div>
      {shelf.length > 0 ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
          {shelf.map((post) => (
            <li key={post.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => press(async (token) => { await placePost(token, post, day); onDone(); }, `It's on ${formatDay(day)}.`)}
                className="flex w-full cursor-pointer items-center gap-3 rounded-[14px] bg-white p-3 text-left font-body font-semibold text-[15px] text-[#253022] hover:ring-2 hover:ring-[#2c4a34] disabled:opacity-60"
              >
                <Thumb url={coverOf(post) ?? undefined} size={56} />
                {cardName(post)}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={lookText}>The evergreen shelf is empty right now.</p>
      )}
      <div className="flex flex-wrap gap-3">
        {next && (
          <Link href={`${PLANNER_PATH}?new=${day}&kind=spotlight&business=${next.id}&time=${time}&month=${month}`} className={pillSecondary}>
            Spotlight {next.name.trim()}, next in line
          </Link>
        )}
        <Link href={`${PLANNER_PATH}?new=${day}&kind=info&time=${time}&month=${month}`} className={pillSecondary}>
          Write something new
        </Link>
      </div>
    </section>
  );
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const BARS: Record<Strand, string> = { campaign: "bg-[#a8552f] text-white", spotlight: "bg-[#f3d9a4] text-[#423926]", evergreen: "bg-[#cfe0c6] text-[#253022]", other: "bg-[#ece5d6] text-[#423926]" };

/** The month as a wall of pictures. On a phone each day is its date and its color. */
function MonthWall({ month, sundays, posts, themes, today, dropIn }: { month: string; sundays: string[]; posts: SocialPost[]; themes: Map<string, { number: number; theme: string }>; today: string; dropIn: DropIn }) {
  const [filling, setFilling] = useState<string | null>(null);
  const columns = "grid grid-cols-7 gap-1 sm:gap-2 xl:grid-cols-[170px_repeat(7,minmax(0,1fr))]";
  const days = sundays.flatMap(weekDaysFrom).filter((day) => day.startsWith(month));
  const planned = days.flatMap((day) => postsOn(posts, day));
  const count = (strand: Strand) => planned.filter((post) => strandOf(post) === strand).length;
  const open = days.filter((day) => day >= today && postsOn(posts, day).length === 0).length;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {(["campaign", "spotlight", "evergreen", "other"] as const).map(
          (strand) =>
            (strand !== "other" || count(strand) > 0) && (
              <Label key={strand} tone={STRANDS[strand].tone}>
                {count(strand)} {strand === "other" ? "Other" : STRANDS[strand].label}
              </Label>
            )
        )}
        {open > 0 && <span className={lookText}>{open} open {open === 1 ? "day" : "days"}. Tap one to drop something in.</span>}
      </div>
      <div aria-hidden="true" className={`${columns} text-center font-body font-semibold text-[15px] text-[#253022]`}>
        <span className="hidden xl:block" />
        {WEEKDAYS.map((name) => (
          <span key={name}>
            {name.slice(0, 3)}
            <span className="hidden xl:inline">{name.slice(3)}</span>
          </span>
        ))}
      </div>
      {sundays.map((sunday) => {
        const theme = themes.get(sunday);
        return (
          <div key={sunday} className="flex flex-col gap-3">
            <div className={columns}>
              <div className={`col-span-7 flex-col justify-center pr-3 font-body xl:col-span-1 xl:flex ${theme ? "flex pt-2 xl:pt-0" : "hidden"}`}>
                <span className="font-semibold text-[13px] text-[#a8552f]">{theme ? `Week ${theme.number}` : weekName(sunday, addDays(sunday, 6))}</span>
                {theme?.theme && <span className="font-bold text-[16px] leading-tight text-[#253022]">{theme.theme}</span>}
              </div>
              {weekDaysFrom(sunday).map((day) =>
                day.startsWith(month) ? (
                  <WallDay key={day} day={day} posts={postsOn(posts, day)} today={today} month={month} filling={filling === day} onFill={() => setFilling(filling === day ? null : day)} />
                ) : (
                  <span key={day} />
                )
              )}
            </div>
            {filling && sundayOf(filling) === sunday && <FillDay key={filling} day={filling} month={month} {...dropIn} onDone={() => setFilling(null)} />}
          </div>
        );
      })}
    </div>
  );
}

function WallDay({ day, posts, today, month, filling, onFill }: { day: string; posts: SocialPost[]; today: string; month: string; filling: boolean; onFill: () => void }) {
  const box = "relative flex min-h-[52px] overflow-hidden rounded-[10px] sm:h-[calc(112px*var(--bigger))] sm:rounded-[14px]";
  const date = (
    <span aria-hidden="true" className={`absolute left-1 top-1 z-10 min-w-[30px] rounded-[9px] px-1 text-center font-body font-bold text-[16px] sm:left-2 sm:top-2 ${day === today ? "bg-[#2c4a34] text-white" : posts.length > 0 ? "bg-[#fffdf6] text-[#253022]" : "text-[#253022]"}`}>
      {Number(day.slice(8))}
    </span>
  );
  const post = posts[0];
  if (!post) {
    if (day < today) return <div className={`${box} bg-[#f1ecdb]`}>{date}</div>;
    return (
      <button type="button" aria-expanded={filling} aria-label={`Fill ${formatLongDay(day)}`} onClick={onFill} className={`${box} cursor-pointer items-center justify-center border-2 border-dashed border-[#6f8f66] bg-[#eaf1e4] hover:bg-[#dfead7]`}>
        {date}
        <span aria-hidden="true" className="hidden pt-4 font-body text-[24px] text-[#2c4a34] sm:block">
          +
        </span>
      </button>
    );
  }
  const strand = strandOf(post);
  const cover = coverOf(post);
  const name = cardName(post);
  return (
    <Link
      href={posts.length > 1 ? plannerHref(month, "calendar") : `${PLANNER_PATH}?post=${post.id}&month=${month}`}
      aria-label={`${formatLongDay(day)}: ${posts.map((each) => `${cardName(each)} (${STRANDS[strandOf(each)].label})`).join(", ")}`}
      className={`${box} flex-col justify-end ${TONES[STRANDS[strand].tone].soft} hover:ring-2 hover:ring-[#2c4a34]`}
    >
      {date}
      <span className="relative hidden flex-1 sm:block">{cover && <Cover url={cover} sizes="(min-width: 1280px) 14vw, 15vw" />}</span>
      <span className={`h-[14px] truncate px-2 font-body font-semibold text-[13px] sm:h-auto sm:py-1 ${BARS[strand]}`}>
        <span className="hidden sm:inline">{posts.length > 1 ? `${name}, +${posts.length - 1}` : (post.business?.name.trim() ?? name)}</span>
      </span>
    </Link>
  );
}

const DAYS_OFFERED = 6;

function Shelf({ posts, today, act }: { posts: SocialPost[]; today: string; act: Act }) {
  const { busy, press } = usePress(act);
  const [using, setUsing] = useState<number | null>(null);
  const shelf = onShelf(posts);
  const open = openDays(posts, today, addDays(sundayOf(today), DAYS_AHEAD), DAYS_OFFERED);
  const addHref = `${PLANNER_PATH}?new=idea&kind=info&evergreen=1`;
  return (
    <section aria-labelledby="shelf-title" className="flex flex-col gap-4">
      <div>
        <h3 id="shelf-title" className={lookTitle}>
          The Evergreen Shelf
        </h3>
        <p className={lookText}>Good any week of the year. Make a bunch, then drop one in whenever a day is empty.</p>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {shelf.map((post) => (
          <li key={post.id} className="flex flex-col gap-3 rounded-[18px] bg-[#e3ecdc] p-4">
            <div className="flex items-center gap-4">
              <Thumb url={coverOf(post) ?? undefined} size={68} />
              <div className="flex min-w-0 flex-col gap-1 font-body">
                <Link href={`${PLANNER_PATH}?post=${post.id}`} className="font-semibold text-[16px] leading-tight text-[#253022] hover:underline">
                  {cardName(post)}
                </Link>
                <button type="button" aria-expanded={using === post.id} aria-label={`Use it: ${cardName(post)}`} onClick={() => setUsing(using === post.id ? null : post.id)} className={`${linkClass} w-fit cursor-pointer font-semibold text-[14px]`}>
                  Use it
                </button>
              </div>
            </div>
            {using === post.id && (
              <div role="group" aria-label="Choose an open day" className="flex flex-wrap gap-2">
                {open.map((day) => (
                  <button
                    key={day}
                    type="button"
                    disabled={busy}
                    onClick={() => press((token) => placePost(token, post, day), `It's on ${formatDay(day)}.`)}
                    className="cursor-pointer rounded-full bg-white px-4 py-2 font-body font-semibold text-[14px] text-[#2c4a34] hover:bg-[#2c4a34] hover:text-white disabled:opacity-60"
                  >
                    {formatDay(day)}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
        <li>
          <Link href={addHref} className="flex h-full min-h-[100px] items-center justify-center gap-3 rounded-[18px] border-2 border-dashed border-[#6f8f66] p-4 font-body font-semibold text-[16px] text-[#2c4a34] hover:bg-[#eaf1e4]">
            <span aria-hidden="true" className="text-[24px] leading-none">
              +
            </span>
            Add to the Shelf
          </Link>
        </li>
      </ul>
    </section>
  );
}
