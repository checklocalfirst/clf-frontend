import { redirect } from "next/navigation";
import { needsAttentionHref } from "@/lib/team/listingsBoard";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Needs attention moved to the listings board (one board, Tessa 2026-12-21): reminders,
// signup problems and listings to approve each have a tab there. Old links still land
// on the matching tab.
export default async function AdminNeedsAttentionRedirect({ searchParams }: { searchParams: SearchParams }) {
  const { tab } = await searchParams;
  redirect(needsAttentionHref(typeof tab === "string" ? tab : undefined));
}
