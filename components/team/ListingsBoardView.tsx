"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import IncompleteListingsTab from "@/components/admin/IncompleteListingsTab";
import NeverSignedInTab from "@/components/admin/NeverSignedInTab";
import { useNeedsAttention } from "@/components/admin/NeedsAttentionProvider";
import ReviewsPage from "@/components/admin/reviews/ReviewsPage";
import SignupProblemsTab from "@/components/admin/SignupProblemsTab";
import Tabs, { type TabItem } from "@/components/admin/Tabs";
import { reviewsPending } from "@/lib/admin/needsAttention";
import { isReviewType } from "@/lib/admin/reviews";
import { listSignupProblems, type SignupProblem } from "@/lib/admin/signupProblems";
import { useAuth } from "@/lib/auth";
import { useApiResource } from "@/lib/useApiResource";
import Banner from "@/components/admin/look/Banner";
import { BannerNumbers } from "@/components/admin/look/cards";
import { getListingsBoard } from "@/lib/team/listingsBoard";
import Board, { type BoardResource } from "./Board";

/** The board's tabs. Everyone gets the board; the rest show owners' emails and send email, so admins only. */
export const BOARD_TABS = ["board", "approve", "reminders", "signup-problems"] as const;
export type BoardTab = (typeof BOARD_TABS)[number];

export function isBoardTab(value: string | null | undefined): value is BoardTab {
  return BOARD_TABS.some((id) => id === value);
}

/**
 * The listings board (Board.tsx): every business by where its listing is, with who acts next.
 * Admins also get the tabs that used to be Reviews (approve listings, photos and suggested
 * edits) and Needs attention (reminder emails, signup problems), so it's all in one place
 * (Tessa, 2026-12-21). The open tab is kept in `?tab=` so links and reloads land on it.
 */
export default function ListingsBoardView() {
  const { user } = useAuth();
  const isAdmin = user?.accountType === "admin";
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  // Loaded here, not in the board, for the banner's numbers.
  const board = useApiResource(getListingsBoard);
  const inStage = (stage: string) => board.data?.filter((listing) => listing.stage === stage).length ?? 0;
  const requested = searchParams.get("tab");
  const active: BoardTab = isAdmin && isBoardTab(requested) ? requested : "board";

  function selectTab(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (id === "board") params.delete("tab");
    else params.set("tab", id);
    if (id !== "approve") params.delete("type");
    if (id !== "board") {
      params.delete("stage");
      params.delete("open");
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-6 max-w-[1000px]">
      <Banner compact title="Listings Board" script="Who do we open the doors for next?" photos={["/membership/radish-hotel.jpg"]} photoPosition="50% 30%">
        {board.data && (
          <BannerNumbers
            numbers={[
              { value: inStage("live"), label: "live" },
              { value: inStage("ready"), label: "ready to go live" },
              { value: inStage("needs_work"), label: "on the way" },
            ]}
          />
        )}
      </Banner>
      {isAdmin ? (
        <AdminTabs active={active} onChange={selectTab} board={board} />
      ) : (
        <Board isAdmin={false} board={board} />
      )}
    </div>
  );
}

function AdminTabs({ active, onChange, board }: { active: BoardTab; onChange: (id: string) => void; board: BoardResource }) {
  const searchParams = useSearchParams();
  // The same request as the nav badge (NeedsAttentionProvider), not a second one.
  const needs = useNeedsAttention();
  // Its own request (the API reads Stripe for it); started with the page so the tab shows a count.
  const signupProblems = useApiResource<SignupProblem[]>(listSignupProblems);
  const data = needs.data;
  const tabs: TabItem[] = [
    { id: "board", label: "Board" },
    { id: "approve", label: "Approve", count: data ? reviewsPending(data) : null },
    { id: "reminders", label: "Reminders", count: data ? data.incomplete.length + data.never_signed_in.length : null },
    { id: "signup-problems", label: "Signup problems", count: signupProblems.data?.length },
  ];
  const type = searchParams.get("type");

  function panel() {
    if (active === "board") return <Board isAdmin board={board} />;
    if (active === "approve") return <ReviewsPage initialType={isReviewType(type) ? type : "all"} />;
    if (active === "signup-problems") {
      const { data: rows, loading, error, refetch } = signupProblems;
      return <SignupProblemsTab data={rows} loading={loading} error={error} refetch={refetch} />;
    }
    if (needs.loading && !data) return <p className="font-body text-[14px] text-[#596155]">Loading…</p>;
    if (needs.error || !data) {
      return (
        <div role="alert" className="flex flex-wrap items-center gap-3 font-body text-[14px] text-red-700">
          <span>{needs.error ?? "Couldn't load this list."}</span>
          <button type="button" onClick={needs.refetch} className="underline cursor-pointer">
            Try again
          </button>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-10">
        <section className="flex flex-col gap-3">
          <h3 className="font-display font-bold text-[18px] text-[#423926]">Unfinished listings</h3>
          <IncompleteListingsTab rows={data.incomplete} onSent={needs.refetch} />
        </section>
        <section className="flex flex-col gap-3">
          <h3 className="font-display font-bold text-[18px] text-[#423926]">Never signed in</h3>
          <NeverSignedInTab rows={data.never_signed_in} onSent={needs.refetch} />
        </section>
      </div>
    );
  }

  return (
    <Tabs label="Listings board" tabs={tabs} active={active} onChange={onChange}>
      {panel()}
    </Tabs>
  );
}
