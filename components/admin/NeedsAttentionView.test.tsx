// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import { notifyAdminCountsChanged, type NeedsAttention } from "@/lib/admin/needsAttention";
import type { SignupProblem } from "@/lib/admin/signupProblems";
import { NeedsAttentionProvider, useAdminNavCounts } from "./NeedsAttentionProvider";
import NeedsAttentionView from "./NeedsAttentionView";

const mocks = vi.hoisted(() => ({ getNeedsAttention: vi.fn(), listSignupProblems: vi.fn(), tab: null as string | null }));

vi.mock("@/lib/auth", () => ({
  useToken: () => "admin-token",
  // useApiResource follows who is signed in.
  useAuth: () => ({ user: { user_id: "admin-1", access_token: "admin-token" } }),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(mocks.tab ? `tab=${mocks.tab}` : "") }));
vi.mock("@/lib/admin/needsAttention", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/needsAttention")>()),
  getNeedsAttention: mocks.getNeedsAttention,
}));
vi.mock("@/lib/admin/signupProblems", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/signupProblems")>()),
  listSignupProblems: mocks.listSignupProblems,
}));

const DATA: NeedsAttention = {
  incomplete: [],
  never_signed_in: [],
  ready_for_review: [{ business_id: 1, name: "Sierra Bakes", slug: "sierra-bakes", listing_submitted_at: "2026-12-05T10:00:00Z" }],
  photos_pending: 2,
  text_edits_pending: 0,
  reviews_pending: 3,
};

const PROBLEMS: SignupProblem[] = [
  { kind: "awaiting_payment", email: "a@example.com", name: "A", customer_id: null, plan: null, attempts: 0, last_attempt_at: null },
  { kind: "checkout_abandoned", email: "b@example.com", name: "B", customer_id: "cus_b", plan: "basic", attempts: 1, last_attempt_at: "2026-12-05T10:00:00Z" },
];

/** A tab's accessible name: its label, then its count. */
const tabName = (label: string, count: number) => new RegExp(`^${label}\\s*\\(${count}\\)$`);

/** Stands in for the admin nav: shows the badge counts it reads. */
function NavBadges() {
  const counts = useAdminNavCounts();
  return <p>{`nav: ${counts.needsAttention ?? "-"} to look at, ${counts.reviewsPending ?? "-"} waiting`}</p>;
}

async function renderAdminArea() {
  await act(async () => {
    render(
      <ToastProvider>
        <NeedsAttentionProvider>
          <NavBadges />
          <NeedsAttentionView />
        </NeedsAttentionProvider>
      </ToastProvider>
    );
  });
}

beforeEach(() => {
  mocks.tab = null;
  mocks.getNeedsAttention.mockResolvedValue(DATA);
  mocks.listSignupProblems.mockResolvedValue(PROBLEMS);
});

afterEach(cleanup);

describe("Needs attention data", () => {
  it("is fetched once for the nav badges and the page together", async () => {
    await renderAdminArea();
    expect(screen.getByText("nav: 1 to look at, 3 waiting")).toBeTruthy();
    expect(screen.getByRole("tab", { name: tabName("Ready for review", 1) })).toBeTruthy();
    expect(mocks.getNeedsAttention).toHaveBeenCalledTimes(1);
  });

  it("is fetched again when something changes the counts", async () => {
    await renderAdminArea();
    await act(async () => notifyAdminCountsChanged());
    expect(mocks.getNeedsAttention).toHaveBeenCalledTimes(2);
  });

  it("gives every tab its row count, Signup problems included", async () => {
    await renderAdminArea();
    expect(screen.getByRole("tab", { name: tabName("Incomplete listings", 0) })).toBeTruthy();
    expect(screen.getByRole("tab", { name: tabName("Never signed in", 0) })).toBeTruthy();
    expect(screen.getByRole("tab", { name: tabName("Signup problems", 2) })).toBeTruthy();
    expect(mocks.listSignupProblems).toHaveBeenCalledTimes(1);
  });
});
