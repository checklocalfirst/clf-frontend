"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { reviewsPending, type NeedsAttention } from "@/lib/admin/needsAttention";
import { listSignupProblems, type SignupProblem } from "@/lib/admin/signupProblems";
import { useApiResource } from "@/lib/useApiResource";
import { useNeedsAttention } from "./NeedsAttentionProvider";
import IncompleteListingsTab from "./IncompleteListingsTab";
import NeverSignedInTab from "./NeverSignedInTab";
import ReadyForReviewTab from "./ReadyForReviewTab";
import SignupProblemsTab from "./SignupProblemsTab";
import Tabs, { type TabItem } from "./Tabs";

const TAB_IDS = ["incomplete", "never-signed-in", "signup-problems", "ready"] as const;
type TabId = (typeof TAB_IDS)[number];

function isTabId(value: string | null): value is TabId {
  return TAB_IDS.some((id) => id === value);
}

/** Every tab shows its row count once its list has loaded. */
function tabsFor(data: NeedsAttention | null, signupProblems: SignupProblem[] | null): TabItem[] {
  return [
    { id: "incomplete", label: "Incomplete listings", count: data?.incomplete.length },
    { id: "never-signed-in", label: "Never signed in", count: data?.never_signed_in.length },
    { id: "signup-problems", label: "Signup problems", count: signupProblems?.length },
    { id: "ready", label: "Ready for review", count: data?.ready_for_review.length },
  ];
}

/**
 * /admin/needs-attention: one place for listings to nudge, owners who never signed in,
 * stuck or duplicate signups, and listings waiting for review. The open tab is kept in
 * `?tab=` so it survives a reload and can be linked to.
 */
export default function NeedsAttentionView() {
  const searchParams = useSearchParams();
  const requested = searchParams.get("tab");
  const active: TabId = isTabId(requested) ? requested : "incomplete";
  // The same request as the nav badges (see NeedsAttentionProvider), not a second one.
  const { data, loading, error, refetch } = useNeedsAttention();
  // Its own request (the API reads Stripe for it, and caches the answer for 5 minutes),
  // started with the page so the tab can show its count. It never holds up the other tabs.
  const signupProblems = useApiResource<SignupProblem[]>(listSignupProblems);

  function selectTab(id: string) {
    const params = new URLSearchParams(window.location.search);
    params.set("tab", id);
    // The native History API updates useSearchParams without a server round trip (Next 16).
    window.history.replaceState(null, "", `?${params.toString()}`);
  }

  function renderPanel() {
    // Signup problems has its own data, so it doesn't wait for the main list.
    if (active === "signup-problems") {
      const { data: rows, loading: checking, error: failed, refetch: recheck } = signupProblems;
      return <SignupProblemsTab data={rows} loading={checking} error={failed} refetch={recheck} />;
    }
    if (loading && !data) return <p className="font-body text-[14px] text-[#596155]">Loading…</p>;
    if (error || !data) {
      return (
        <div role="alert" className="flex flex-wrap items-center gap-3 font-body text-[14px] text-red-700">
          <span>{error ?? "Couldn't load this list."}</span>
          <button type="button" onClick={refetch} className="underline cursor-pointer">
            Try again
          </button>
        </div>
      );
    }
    if (active === "incomplete") return <IncompleteListingsTab rows={data.incomplete} onSent={refetch} />;
    if (active === "never-signed-in") return <NeverSignedInTab rows={data.never_signed_in} onSent={refetch} />;
    return <ReadyForReviewTab rows={data.ready_for_review} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-[24px] font-bold text-[#423926]">Needs attention</h2>
        <p className="font-body text-[14px] text-[#596155]">
          Listings to nudge, owners to help sign in, and signups that got stuck. Every email is previewed and
          confirmed before it&apos;s sent.
        </p>
      </div>

      {data && reviewsPending(data) > 0 && (
        <p className="rounded-[12px] border border-amber-200 bg-amber-50 px-4 py-3 font-body text-[14px] text-amber-900">
          {reviewsPending(data)} {reviewsPending(data) === 1 ? "item is" : "items are"} waiting for review: new
          listings, photos and suggested edits.{" "}
          <Link href="/admin/reviews" className="font-semibold underline">
            Open Reviews
          </Link>
        </p>
      )}

      <Tabs label="Needs attention" tabs={tabsFor(data, signupProblems.data)} active={active} onChange={selectTab}>
        {renderPanel()}
      </Tabs>
    </div>
  );
}
