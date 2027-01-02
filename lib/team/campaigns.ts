/**
 * Campaigns in the social media planner (/team/social/campaigns on the API). Posts belong to
 * one through `campaign_id`; jobs for one are ordinary to-dos (messageBoard.ts), so they're on
 * each person's own list too.
 */
import type { Tone } from "@/components/admin/look/styles";
import { apiFetch } from "../api";
import type { Todo } from "./messageBoard";
import { addDays, addMonths, BUSINESS_KINDS, defaultTitle, type SocialPost } from "./socialPlanner";

export type GoalKind = "accounts" | "listings" | "other";

export interface CampaignGoal {
  /** The API counts accounts and listings itself; the team keeps `count` for the rest. */
  kind: GoalKind;
  label: string;
  target: number;
  count: number;
}

export interface CampaignInput {
  name: string;
  tagline: string | null;
  /** Both, or neither: an idea for later. */
  starts_on: string | null;
  ends_on: string | null;
  /** One for each Sunday-to-Saturday week, from the one it starts in. */
  week_themes: string[];
  goals: CampaignGoal[];
}

export interface Campaign extends CampaignInput {
  id: number;
  /** Newest first. */
  ideas: { id: number; idea: string; created_by: string | null }[];
  version: number;
}

export interface CampaignJobs {
  /** True until a team account has ticked every message on Home. Everyone's jobs are empty then. */
  locked: boolean;
  people: { user_id: string; name: string; todos: Todo[] }[];
}

const PATH = "/team/social/campaigns";
const send = <T>(method: "POST" | "PUT" | "DELETE", path: string, token: string, body?: object) => apiFetch<T>(`${PATH}${path}`, { method, token, body: body && JSON.stringify(body) });

export const listCampaigns = (token: string) => apiFetch<Campaign[]>(PATH, { token });
export const listCampaignPosts = (token: string, id: number) => apiFetch<SocialPost[]>(`${PATH}/${id}/posts`, { token });
export const getCampaignJobs = (token: string, id: number) => apiFetch<CampaignJobs>(`${PATH}/${id}/jobs`, { token });
export const createCampaign = (token: string, input: CampaignInput) => send<Campaign>("POST", "", token, input);
export const updateCampaign = (token: string, id: number, version: number, input: CampaignInput) => send<Campaign>("PUT", `/${id}`, token, { ...input, version });
export const deleteCampaign = (token: string, id: number) => send<void>("DELETE", `/${id}`, token);
export const addIdea = (token: string, id: number, idea: string) => send<void>("POST", `/${id}/ideas`, token, { idea });
export const removeIdea = (token: string, id: number, ideaId: number) => send<void>("DELETE", `/${id}/ideas/${ideaId}`, token);
/** Turns an idea into a draft with no day yet. */
export const makePostFromIdea = (token: string, id: number, ideaId: number) => send<SocialPost>("POST", `/${id}/ideas/${ideaId}/post`, token);

/** One more toward a goal the team counts by hand. */
export const addToGoal = (token: string, campaign: Campaign, index: number) =>
  updateCampaign(token, campaign.id, campaign.version, { ...campaign, goals: campaign.goals.map((goal, i) => (i === index ? { ...goal, count: goal.count + 1 } : goal)) });

/** What the goals the API counts are called. */
export const GOAL_LABELS: Record<Exclude<GoalKind, "other">, string> = { accounts: "new local accounts", listings: "new live listings" };

/* ── Weeks, Sunday to Saturday ────────────────────────────────────────── */

/** The Sunday on or before `day`. */
export const sundayOf = (day: string): string => addDays(day, -new Date(`${day}T00:00:00Z`).getUTCDay());

/** The Sundays of every week that touches first..last. */
export function weeksFrom(first: string, last: string): string[] {
  const weeks: string[] = [];
  for (let sunday = sundayOf(first); sunday <= last; sunday = addDays(sunday, 7)) weeks.push(sunday);
  return weeks;
}

export const monthSundays = (month: string): string[] => weeksFrom(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1));

export const campaignWeeks = ({ starts_on, ends_on, week_themes }: Pick<CampaignInput, "starts_on" | "ends_on" | "week_themes">): { sunday: string; theme: string }[] =>
  starts_on && ends_on ? weeksFrom(starts_on, ends_on).map((sunday, i) => ({ sunday, theme: week_themes[i]?.trim() ?? "" })) : [];

/* ── What's on ────────────────────────────────────────────────────────── */

/** The one running today, else the next to start. */
export const currentCampaign = (campaigns: readonly Campaign[], today: string): Campaign | null =>
  campaigns.filter(({ ends_on }) => ends_on && ends_on >= today).sort((a, b) => a.starts_on!.localeCompare(b.starts_on!))[0] ?? null;

export type Strand = "campaign" | "spotlight" | "evergreen" | "other";
export const STRANDS: Record<Strand, { label: string; tone: Tone }> = {
  campaign: { label: "Campaign", tone: "rust" },
  spotlight: { label: "Spotlight", tone: "gold" },
  evergreen: { label: "Evergreen", tone: "green" },
  other: { label: "Post", tone: "plain" },
};

/** Which strand of the month a post is. A spotlight that fits a campaign is still a spotlight. */
export function strandOf({ kind, business, evergreen, campaign_id }: Pick<SocialPost, "kind" | "business" | "evergreen" | "campaign_id">): Strand {
  if (business || BUSINESS_KINDS.has(kind)) return "spotlight";
  if (evergreen) return "evergreen";
  return campaign_id ? "campaign" : "other";
}

/** The evergreen posts waiting for a day. */
export const onShelf = (posts: readonly SocialPost[]): SocialPost[] => posts.filter((post) => post.evergreen && !post.post_date);

/** Feed posts on a day, in order. Stories have their own tab. */
export const postsOn = (posts: readonly SocialPost[], day: string): SocialPost[] => posts.filter((post) => post.post_date === day && post.format !== "story");

/** The next days from `today` with nothing planned, up to `count`, without going past `last`. */
export function openDays(posts: readonly SocialPost[], today: string, last: string, count: number): string[] {
  const open: string[] = [];
  for (let day = today; day <= last && open.length < count; day = addDays(day, 1)) if (postsOn(posts, day).length === 0) open.push(day);
  return open;
}

/** What goes on a post's card: its own name, or the business's when nobody named it. */
export const cardName = ({ title, kind, business }: SocialPost): string => (business && title === defaultTitle(kind, business.name) ? business.name.trim() : title);
