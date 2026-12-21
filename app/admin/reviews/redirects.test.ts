import { describe, expect, it, vi } from "vitest";

// redirect() throws in Next; here it just records where it was sent.
const redirect = vi.fn((url: string) => {
  throw new Error(`redirect:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

const { default: photos } = await import("../photos/page");
const { default: edits } = await import("../edits/page");
const { default: reviews } = await import("./page");
const { default: needsAttention } = await import("../needs-attention/page");

const visit = async (page: typeof photos, params: Record<string, string | string[]>) =>
  page({ searchParams: Promise.resolve(params) }).catch((err: Error) => err.message);

const BOARD = "/admin/team/listings";

describe("old review pages redirect to the listings board's Approve tab", () => {
  it("/admin/photos goes to the photos filter, keeping its query", async () => {
    expect(await visit(photos, {})).toBe(`redirect:${BOARD}?tab=approve&type=photos`);
    expect(await visit(photos, { status: "pending", business: ["4", "5"] })).toBe(
      `redirect:${BOARD}?tab=approve&type=photos&status=pending&business=4&business=5`
    );
  });

  it("/admin/edits goes to the suggested edits filter", async () => {
    expect(await visit(edits, {})).toBe(`redirect:${BOARD}?tab=approve&type=text`);
    expect(await visit(edits, { type: "photos", status: "in_review" })).toBe(`redirect:${BOARD}?tab=approve&type=text&status=in_review`);
  });

  it("/admin/reviews keeps its filter", async () => {
    expect(await visit(reviews, {})).toBe(`redirect:${BOARD}?tab=approve`);
    expect(await visit(reviews, { type: "listings" })).toBe(`redirect:${BOARD}?tab=approve&type=listings`);
    expect(await visit(reviews, { type: "nonsense" })).toBe(`redirect:${BOARD}?tab=approve`);
  });

  it("/admin/needs-attention goes to the matching board tab", async () => {
    expect(await visit(needsAttention, {})).toBe(`redirect:${BOARD}?tab=reminders`);
    expect(await visit(needsAttention, { tab: "never-signed-in" })).toBe(`redirect:${BOARD}?tab=reminders`);
    expect(await visit(needsAttention, { tab: "signup-problems" })).toBe(`redirect:${BOARD}?tab=signup-problems`);
    expect(await visit(needsAttention, { tab: "ready" })).toBe(`redirect:${BOARD}?tab=approve&type=listings`);
  });
});
