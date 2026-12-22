import { apiFetch } from "../api";
import { addDays, instagramHandle, type SocialBusiness } from "./socialPlanner";

/**
 * Our daily Instagram stories. They go up by hand, because Instagram only lets someone
 * reshare a post from its app. The planner says whose turn it is and keeps the count.
 */
export type StoryKind = "reshare" | "own_post" | "out_and_about";

export interface SocialStory {
  id: number;
  story_date: string;
  kind: StoryKind;
  business_id: number | null;
  post_id: number | null;
}

/** Tessa's goal for a day (December 2026). */
export const STORIES_MIN = 3;
export const STORIES_MAX = 8;

/** The past 90 days, newest first. */
export function listStories(token: string): Promise<SocialStory[]> {
  return apiFetch<SocialStory[]>("/team/social/stories", { token });
}

/** Records one that went up today. */
export async function logStory(token: string, story: { kind: StoryKind; business_id?: number; post_id?: number }): Promise<void> {
  await apiFetch("/team/social/stories", { method: "POST", token, body: JSON.stringify(story) });
}

export async function removeStory(token: string, id: number): Promise<void> {
  await apiFetch(`/team/social/stories/${id}`, { method: "DELETE", token });
}

/** How today is going, in words. */
export function storyGoal(count: number): string {
  if (count < STORIES_MIN) return `${STORIES_MIN - count} more to reach ${STORIES_MIN}.`;
  if (count < STORIES_MAX) return `The goal is met. There's room for up to ${STORIES_MAX - count} more.`;
  return "That's plenty for one day.";
}

/** How many went up on each of the past `days` days, oldest first, today last. */
export function storiesByDay(stories: readonly SocialStory[], today: string, days = 7): { day: string; count: number }[] {
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i - days + 1);
    return { day, count: stories.filter(({ story_date }) => story_date === day).length };
  });
}

export interface ReshareTurn {
  business: SocialBusiness;
  handle: string;
  /** The last day they were on our story before today. */
  last: string | null;
}

/**
 * Whose posts to look at first: whoever has waited longest. Today's ticks don't count, so
 * the list holds still while someone works down it. Leaves out businesses with no Instagram.
 */
export function reshareTurns(businesses: readonly SocialBusiness[], stories: readonly SocialStory[], today: string): ReshareTurn[] {
  const last = new Map<number, string>();
  for (const { business_id, story_date } of stories) {
    if (business_id && story_date < today && story_date > (last.get(business_id) ?? "")) last.set(business_id, story_date);
  }
  return businesses
    .flatMap((business) => {
      const handle = instagramHandle(business.instagram_url);
      return handle ? [{ business, handle, last: last.get(business.id) ?? null }] : [];
    })
    .sort((a, b) => (a.last ?? "").localeCompare(b.last ?? "") || a.business.name.trim().localeCompare(b.business.name.trim()));
}
