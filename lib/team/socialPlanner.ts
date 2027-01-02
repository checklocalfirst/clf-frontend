/**
 * The social media planner (/team/social on the API): what goes on Instagram and Facebook,
 * when, and whether Tessa has approved it. It only plans. People publish each post by hand
 * and mark it posted here.
 *
 * Days are plain "2026-12-22" strings on Reno's calendar, and the date math below never
 * touches the viewer's time zone. The rules (two business features a week, the standard
 * week, caption advice) come from the CLF social media guide.
 */
import type { ReelVideo } from "./socialVideo";
import { apiFetch } from "../api";
import { BUSINESS_TIME_ZONE } from "../hours";

export type PostKind = "spotlight" | "meet_owner" | "welcome" | "info" | "reno" | "recruiting" | "other";
/** "undecided" is a reel or a carousel, and whoever makes it picks. Only a draft can be. */
export type PostFormat = "undecided" | "photo" | "carousel" | "reel" | "story";
export type PostPlatform = "instagram" | "facebook";
export type PostStatus = "draft" | "ready" | "approved" | "scheduled" | "posted";

export interface PostPhoto {
  /** Negative for a photo we took (see teamPhotos.ts). */
  id: number;
  url: string;
}

export interface SocialPost {
  id: number;
  post_date: string | null;
  /** "09:00", Reno time. */
  post_time: string | null;
  kind: PostKind;
  format: PostFormat;
  platforms: PostPlatform[];
  title: string;
  business: { id: number; name: string; live: boolean } | null;
  caption: string | null;
  photos: PostPhoto[];
  media_link: string | null;
  status: PostStatus;
  review_note: string | null;
  posted_url: string | null;
  /** Its place in the grid among posts with the same day and time, or no day: highest first. */
  grid_order: number;
  /** When it went up, for a post brought in from Instagram. */
  instagram_posted_at: string | null;
  /** That post's own picture, which it shows in place of listing photos. */
  cover_url: string | null;
  /** A reel's uploaded video. Cleared away a day after it's up. */
  video: ReelVideo | null;
  /** On Instagram, a trial first: only people who don't follow us see it until it's shared with everyone. */
  trial_reel: boolean;
  campaign_id: number | null;
  /** Good any week of the year. With no day, it waits on the evergreen shelf. */
  evergreen: boolean;
  /** While scheduled: it goes up by itself at its time, instead of by hand. */
  auto_post: boolean;
  /** It's going up right now. */
  publishing: boolean;
  /** Why it didn't go up. It waits for a person. */
  publish_problem: string | null;
  /** Something to finish by hand after it went up. */
  publish_note: string | null;
  facebook_url: string | null;
  /** Sent back with every change, so nobody overwrites or approves words they haven't seen. */
  version: number;
  created_by: string | null;
}

export interface SocialBusiness {
  id: number;
  name: string;
  slug: string;
  city: string | null;
  neighborhood: string | null;
  address_label: string | null;
  description: string | null;
  about_owner: string | null;
  instagram_url: string | null;
  premium: boolean;
  /** The day of its newest feature, past or planned; null when never. */
  last_featured: string | null;
  /** Its features since this day last year, planned ones included. */
  features: number;
  /** Its listing's photos, then the ones we took, whose type is "team". `thumb` is a small copy, or the photo. */
  photos: (PostPhoto & { type: string; thumb: string })[];
}

/** What a save sends. The API replaces the whole post with it. */
export interface PostInput {
  post_date: string | null;
  post_time: string | null;
  kind: PostKind;
  format: PostFormat;
  platforms: PostPlatform[];
  title: string;
  business_id: number | null;
  caption: string | null;
  photo_ids: number[];
  media_link: string | null;
  video_path: string | null;
  video_seconds: number | null;
  trial_reel: boolean;
  campaign_id: number | null;
  evergreen: boolean;
}

/* ── Labels ───────────────────────────────────────────────────────────── */

export const KIND_LABELS: Record<PostKind, string> = {
  spotlight: "Business spotlight",
  meet_owner: "Meet the owner",
  welcome: "New to CLF welcome",
  info: "Check local first tip",
  reno: "Reno post",
  recruiting: "For business owners",
  other: "Something else",
};

export const FORMAT_LABELS: Record<PostFormat, string> = {
  undecided: "Reel or carousel, team picks",
  carousel: "Carousel (several photos)",
  photo: "One photo",
  reel: "Reel (video)",
  story: "Story",
};

/** What a planned post can be. We don't do one-photo posts (Tessa, 2026-12-30); older ones keep that name. */
export const FORMATS_TO_PLAN: readonly PostFormat[] = ["undecided", "carousel", "reel", "story"];

export const formatLabel = ({ format, trial_reel }: Pick<SocialPost, "format" | "trial_reel">): string => (trial_reel ? "Trial reel" : FORMAT_LABELS[format]);

export const PLATFORM_LABELS: Record<PostPlatform, string> = { instagram: "Instagram", facebook: "Facebook" };

export const STATUS_LABELS: Record<PostStatus, string> = {
  draft: "Draft",
  ready: "Ready for Tessa",
  approved: "Approved",
  scheduled: "Scheduled",
  posted: "Posted",
};

/** Kinds that are about one business, so the form asks which. */
export const BUSINESS_KINDS: ReadonlySet<PostKind> = new Set<PostKind>(["spotlight", "meet_owner", "welcome"]);

/* ── API ──────────────────────────────────────────────────────────────── */

export function listPosts(token: string, from: string, to: string): Promise<SocialPost[]> {
  return apiFetch<SocialPost[]>(`/team/social/posts?from=${from}&to=${to}`, { token });
}

/** Whether scheduled posts go up by themselves. "practice" does everything except send them. */
export type PostingMode = "off" | "practice" | "live";

export async function getPostingMode(token: string): Promise<PostingMode> {
  return (await apiFetch<{ mode: PostingMode }>("/team/social/posting", { token })).mode;
}

/** Formats that can go up by themselves. Stories are posted by hand. */
export const canAutoPost = ({ format }: Pick<SocialPost, "format">): boolean => format !== "story" && format !== "undecided";

/** True once a post set to go up by itself should be on its way. */
export function isGoingUp(post: SocialPost, clock: string): boolean {
  return post.status === "scheduled" && post.auto_post && !post.publish_problem && (post.publishing || `${post.post_date} ${post.post_time}` <= clock);
}

const RENO_CLOCK = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Reno's clock now, "2026-12-22 09:05", to compare with a post's day and time. */
export const renoClock = (now = new Date()): string => RENO_CLOCK.format(now).replace(", ", " ");

export function getPost(token: string, id: number): Promise<SocialPost> {
  return apiFetch<SocialPost>(`/team/social/posts/${id}`, { token });
}

/** Live businesses in the order they're due a feature, evened out by the API. Only Premium members get posts and stories. */
export function listSocialBusinesses(token: string): Promise<SocialBusiness[]> {
  return apiFetch<SocialBusiness[]>("/team/social/businesses", { token });
}

/** A feature that went up before the planner, so everyone's turns are counted. */
export function recordPastFeature(
  token: string,
  input: { business_id: number; post_date: string; format: PostFormat; posted_url: string | null }
): Promise<SocialPost> {
  return apiFetch<SocialPost>("/team/social/past-features", { method: "POST", token, body: JSON.stringify(input) });
}

/** Adds one post that's already on Instagram. False when the planner had it already. */
export async function importPastPost(
  token: string,
  input: { posted_at: string; format: PostFormat; caption: string; business_id: number | null },
  cover: File | null
): Promise<boolean> {
  const form = new FormData();
  form.append("posted_at", input.posted_at);
  form.append("format", input.format);
  if (input.caption) form.append("caption", input.caption);
  if (input.business_id) form.append("business_id", String(input.business_id));
  if (cover) form.append("photo", cover, cover.name);
  const { added } = await apiFetch<{ added: boolean }>("/team/social/past-posts", { method: "POST", token, body: form });
  return added;
}

export function createPost(token: string, input: PostInput): Promise<SocialPost> {
  return apiFetch<SocialPost>("/team/social/posts", { method: "POST", token, body: JSON.stringify(input) });
}

export function updatePost(token: string, id: number, version: number, input: PostInput): Promise<SocialPost> {
  return apiFetch<SocialPost>(`/team/social/posts/${id}`, { method: "PUT", token, body: JSON.stringify({ ...input, version }) });
}

/** Drops a draft with no day yet, such as an evergreen one, into a day. */
export function placePost(token: string, { id, version }: SocialPost, day: string): Promise<SocialPost> {
  return apiFetch<SocialPost>(`/team/social/posts/${id}/day`, { method: "PUT", token, body: JSON.stringify({ post_date: day, post_time: standardSlot(day).time, version }) });
}

/** Goes with a step: Tessa's note, a posted link, or `auto` to have a scheduled post go up by itself. */
export type StepExtra = { note?: string; posted_url?: string; auto?: "at_time" | "now" };

export function setPostStatus(
  token: string,
  id: number,
  input: { status: PostStatus; version: number } & StepExtra
): Promise<SocialPost> {
  return apiFetch<SocialPost>(`/team/social/posts/${id}/status`, { method: "PUT", token, body: JSON.stringify(input) });
}

/** A post that takes the day, time and place another one had. */
export interface GridMove {
  id: number;
  version: number;
  takes: number;
}

/** Saves the grid's new order: every move, or none of them. */
export function moveOnGrid(token: string, moves: GridMove[]): Promise<void> {
  return apiFetch<void>("/team/social/grid", { method: "PUT", token, body: JSON.stringify({ moves }) });
}

export function deletePost(token: string, id: number): Promise<void> {
  return apiFetch<void>(`/team/social/posts/${id}`, { method: "DELETE", token });
}

/* ── Days ─────────────────────────────────────────────────────────────── */

const DAY_MS = 86_400_000;
const toUtc = (day: string) => Date.parse(`${day}T00:00:00Z`);
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

// Canada's English writes dates as 2026-12-22.
const RENO_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_TIME_ZONE });

export function todayInReno(now: Date = new Date()): string {
  return RENO_DAY.format(now);
}

export function addDays(day: string, count: number): string {
  return fromUtc(toUtc(day) + count * DAY_MS);
}

/** The Monday on or before `day`. */
export function mondayOf(day: string): string {
  return addDays(day, -((new Date(toUtc(day)).getUTCDay() + 6) % 7));
}

/** The seven days starting at `monday`. */
export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** The Mondays of every week that touches `month` ("2026-12"). */
export function monthWeeks(month: string): string[] {
  const last = addDays(`${addMonths(month, 1)}-01`, -1);
  const weeks: string[] = [];
  for (let monday = mondayOf(`${month}-01`); monday <= last; monday = addDays(monday, 7)) weeks.push(monday);
  return weeks;
}

export function addMonths(month: string, count: number): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + count, 1)).toISOString().slice(0, 7);
}

export function isMonth(value: string | null | undefined): value is string {
  return !!value && /^20\d\d-(0[1-9]|1[0-2])$/.test(value);
}

export function isDay(value: string | null | undefined): value is string {
  return !!value && /^20\d\d-\d\d-\d\d$/.test(value) && !Number.isNaN(toUtc(value)) && fromUtc(toUtc(value)) === value;
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
  return (day: string) => formatter.format(toUtc(day));
};
/** "Tue, Dec 29" */
export const formatDay = format({ weekday: "short", month: "short", day: "numeric" });
/** "Tuesday, December 29", for screen readers and labels. */
export const formatLongDay = format({ weekday: "long", month: "long", day: "numeric" });
export const formatShort = format({ month: "short", day: "numeric" });
const formatMonthName = format({ month: "long", year: "numeric" });

export const formatMonth = (month: string) => formatMonthName(`${month}-01`);

/** "Dec 28 to Jan 3" */
export const formatWeek = (monday: string) => `${formatShort(monday)} to ${formatShort(addDays(monday, 6))}`;

/* ── The week ─────────────────────────────────────────────────────────── */

/** Tessa's rule: feature at least this many Premium members every week. */
export const FEATURES_PER_WEEK = 2;

/** The businesses featured in a week, each once. Stories don't count (the guide's rule). */
export function featuredIn(posts: readonly SocialPost[], monday: string): { id: number; name: string }[] {
  const end = addDays(monday, 6);
  const featured = new Map<number, string>();
  for (const { business, format: postFormat, post_date } of posts) {
    if (business && postFormat !== "story" && post_date && post_date >= monday && post_date <= end) featured.set(business.id, business.name);
  }
  return [...featured].map(([id, name]) => ({ id, name }));
}

export interface Slot {
  label: string;
  kind: PostKind;
  format: PostFormat;
  time: string;
}

/**
 * The guide's daily week, Monday first (Tessa, 2026-12-22: work up to a post every day). These
 * are suggestions: an open day can stay open as long as the week has its two features.
 */
export const STANDARD_WEEK: readonly Slot[] = [
  { label: "Business feature", kind: "spotlight", format: "undecided", time: "09:00" },
  { label: "Business feature", kind: "spotlight", format: "undecided", time: "09:00" },
  { label: "Tip", kind: "info", format: "undecided", time: "18:00" },
  { label: "Business reel", kind: "spotlight", format: "reel", time: "09:00" },
  { label: "Reno post", kind: "reno", format: "undecided", time: "09:00" },
  { label: "Meet the owner", kind: "meet_owner", format: "undecided", time: "10:00" },
  { label: "Business feature", kind: "spotlight", format: "undecided", time: "10:00" },
];

/** The standard week's post for `day`. */
export const standardSlot = (day: string): Slot => STANDARD_WEEK[(new Date(toUtc(day)).getUTCDay() + 6) % 7];

/** What the standard week suggests for `day`, unless it's past or already has a feed post. */
export function suggestedSlot(day: string, posts: readonly SocialPost[], today: string): Slot | null {
  if (day < today || posts.some((post) => post.post_date === day && post.format !== "story")) return null;
  return standardSlot(day);
}

/** How far ahead turns are given out: the most days one request to the API can cover, from a Monday. */
export const DAYS_AHEAD = 118;

/**
 * Gives each open business feature from today on to whoever is due next, one turn each.
 * Businesses with a feature already planned are left out. `posts` must cover the days from
 * today to `last`.
 */
export function turnsAhead(posts: readonly SocialPost[], businesses: readonly SocialBusiness[], today: string, last: string): Map<string, SocialBusiness> {
  const due = businesses.filter((business) => business.premium && (business.last_featured ?? "") < today);
  const turns = new Map<string, SocialBusiness>();
  for (let day = today; day <= last && turns.size < due.length; day = addDays(day, 1)) {
    const slot = suggestedSlot(day, posts, today);
    if (slot && BUSINESS_KINDS.has(slot.kind)) turns.set(day, due[turns.size]);
  }
  return turns;
}

/* ── The grid ─────────────────────────────────────────────────────────── */

/**
 * The posts on our Instagram profile's grid, newest first the way Instagram shows them:
 * ideas with no day yet on top, then the latest day down to the oldest. Stories and
 * Facebook-only posts never show there, and evergreen ones wait until they have a day.
 */
export function gridPosts(posts: readonly SocialPost[]): SocialPost[] {
  const when = ({ post_date, post_time }: SocialPost) => (post_date ? `${post_date} ${post_time ?? ""}` : "9999");
  return posts
    .filter((post) => post.format !== "story" && post.platforms.includes("instagram") && !(post.evergreen && !post.post_date))
    .sort((a, b) => when(b).localeCompare(when(a)) || b.grid_order - a.grid_order);
}

/** The picture a post shows: Instagram's own for one brought in from there, or its first listing photo. */
export const coverOf = (post: SocialPost): string | null => post.cover_url ?? post.photos[0]?.url ?? null;

/** Why a post has to stay where it is on the grid; null when it can move. The API checks the same. */
export function stuckBecause(post: SocialPost, today: string): string | null {
  if (post.status === "posted") return "It's already up.";
  if (post.status === "scheduled") return "It's already scheduled in Instagram or Planoly.";
  if (post.post_date && post.post_date < today) return "Its day has passed. Open it to mark it posted or choose a new day.";
  return null;
}

/* ── Captions ─────────────────────────────────────────────────────────── */

export const CAPTION_MAX = 2200;

/** "https://www.instagram.com/blackholebodypiercing/" gives "blackholebodypiercing". */
export function instagramHandle(url: string | null): string | null {
  const handle = url?.match(/instagram\.com\/([A-Za-z0-9._]+)/i)?.[1];
  return handle && !["p", "reel", "explore", "stories"].includes(handle.toLowerCase()) ? handle : null;
}

/** The first whole sentences of `text`, up to `max` characters and never past its first paragraphs. */
function openingSentences(text: string | null, max: number): string {
  const sentences = (text ?? "").replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+["”’)]*(?=\s|$)/g) ?? [];
  let opening = "";
  for (const sentence of sentences) {
    const next = `${opening} ${sentence.trim()}`.trim();
    if (next.length > max) break;
    opening = next;
  }
  return opening;
}

/** Where they are, the way their listing says it. Never a street address. */
function whereabouts(business: SocialBusiness): string | null {
  if (business.address_label?.trim()) return business.address_label.trim();
  return [business.neighborhood, business.city].map((part) => part?.trim()).filter(Boolean).join(", ") || null;
}

/**
 * A caption to start from, in the guide's layout. Every word about the business is copied
 * from its live listing, so nothing is made up; the person still rewrites the opening.
 */
export function captionStarter(business: SocialBusiness, kind: PostKind): string {
  const name = business.name.trim();
  const ownWords = kind === "meet_owner" ? openingSentences(business.about_owner, 450) : "";
  const about = openingSentences(business.description, 450);
  const where = whereabouts(business);
  const handle = instagramHandle(business.instagram_url);
  const inSparks = business.city?.trim().toLowerCase() === "sparks";
  return [
    kind === "welcome" ? `Say hi to ${name}, new on Check Local First.` : null,
    ownWords ? `“${ownWords}”` : about || null,
    [where && `📍 ${where}`, `Find ${name} on checklocalfirst.com (link in bio)`].filter(Boolean).join("\n"),
    handle && `@${handle}`,
    `#checklocalfirst #checklocalfirstreno #renolocal${inSparks ? " #sparksnv" : ""}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Listing photos to start a post with. A reel starts with none: it needs its video. */
export function photoStarter(business: SocialBusiness, kind: PostKind, format: PostFormat): number[] {
  if (format === "reel") return [];
  const photos = business.photos.filter(({ type }) => type !== "timeline");
  if (kind === "meet_owner") photos.sort((a, b) => Number(b.type === "owner") - Number(a.type === "owner"));
  return photos.slice(0, format === "photo" || format === "story" ? 1 : 5).map(({ id }) => id);
}

/** Instagram takes at most 5 hashtags in a post or reel (since December 2025). */
export const HASHTAGS_MAX = 5;

/** The guide's hashtags, by group. */
export const HASHTAG_GROUPS: readonly { label: string; tags: readonly string[] }[] = [
  { label: "Always", tags: ["#checklocalfirst", "#checklocalfirstreno"] },
  { label: "Reno", tags: ["#reno", "#renonv", "#renonevada", "#biggestlittlecity", "#renolocal", "#shoplocalreno", "#supportlocalreno"] },
  { label: "Area", tags: ["#midtownreno", "#sparksnv", "#northernnevada", "#renotahoe"] },
  { label: "What they do", tags: ["#renocoffee", "#renofood", "#renovintage", "#renosmallbusiness", "#renomakers", "#renoartist", "#renoyoga", "#renowellness"] },
  { label: "Seasonal", tags: ["#smallbusinesssaturday", "#shopsmall", "#renoholidays", "#artown"] },
];

export const hashtagsIn = (caption: string): string[] => caption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
export const hasHashtag = (caption: string, tag: string) => hashtagsIn(caption).some((other) => other.toLowerCase() === tag.toLowerCase());

/** Takes `tag` out of the caption, or adds it to the line of hashtags at the end. */
export function toggleHashtag(caption: string, tag: string): string {
  if (hasHashtag(caption, tag)) return caption.replace(new RegExp(`[ \\t]*${tag}(?![\\p{L}\\p{N}_])`, "giu"), "").replace(/^[ \t]+(?=#)/gm, "").trimEnd();
  const text = caption.trimEnd();
  const endsInHashtags = /(^|\n)\s*#[^\n]*$/.test(text);
  return text ? `${text}${endsInHashtags ? " " : "\n\n"}${tag}` : tag;
}

/** Phrases the guide asks us to avoid. */
const STOCK_PHRASES = [
  "one-stop shop",
  "elevate your",
  "nestled in",
  "more than just a",
  "embark on",
  "where passion meets",
  "hidden gem",
  "don't miss out",
  "hurry",
  "last chance",
];

/** Friendly reminders from the guide. None of them stop a save. */
export function captionTips(caption: string, post: { kind: PostKind; format: PostFormat }, business: SocialBusiness | null): string[] {
  const text = caption.trim();
  if (!text) return [];
  const tips: string[] = [];
  const plain = text.toLowerCase().replace(/’/g, "'");
  const hashtags = hashtagsIn(text);
  const words = text.replace(/[#@]\S+/g, "").split(/\s+/).filter(Boolean).length;

  if (/^(happy (mon|tues|wednes|thurs|fri|satur|sun)day|check out)/.test(plain)) {
    tips.push("Open with something specific. Only the first line shows before “more”.");
  }
  const stock = STOCK_PHRASES.find((phrase) => plain.includes(phrase));
  if (stock) tips.push(`“${stock}” sounds like an ad. Say it the way you'd tell a friend.`);
  if ((text.match(/!/g) ?? []).length > 2) tips.push("Keep it to 2 exclamation points.");
  if (/\$\d/.test(text)) tips.push("It mentions a price. Check it's current before it goes up.");
  if (business && post.format !== "story") {
    const handle = instagramHandle(business.instagram_url);
    if (handle && !plain.includes(`@${handle.toLowerCase()}`)) tips.push(`Tag them in the caption: @${handle}`);
    if (!plain.includes("checklocalfirst.com")) tips.push("Tell people to find them on checklocalfirst.com.");
    if ((post.format === "carousel" || post.format === "photo") && words > 150) tips.push(`It's ${words} words. Business posts read best at 50 to 150.`);
  }
  if (post.format !== "story") {
    if (hashtags.length < 3) tips.push(`Use 3 to ${HASHTAGS_MAX} hashtags (${hashtags.length} now).`);
    if (hashtags.length > HASHTAGS_MAX) tips.push(`Instagram allows ${HASHTAGS_MAX} hashtags at most. Take out ${hashtags.length - HASHTAGS_MAX}.`);
    if (!hashtags.some((tag) => tag.toLowerCase() === "#checklocalfirst")) tips.push("Add #checklocalfirst.");
  }
  return tips;
}

/** The calendar name when nobody typed one: "Elm Books: Business spotlight". */
export function defaultTitle(kind: PostKind, businessName: string | null): string {
  const label = KIND_LABELS[kind];
  return businessName ? `${businessName.trim().slice(0, 90)}: ${label}` : label;
}
