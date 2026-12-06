import { describe, expect, it, vi } from "vitest";

// redirect() throws in Next; here it just records where it was sent.
const redirect = vi.fn((url: string) => {
  throw new Error(`redirect:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

const { default: photos } = await import("../photos/page");
const { default: edits } = await import("../edits/page");

const visit = async (page: typeof photos, params: Record<string, string | string[]>) =>
  page({ searchParams: Promise.resolve(params) }).catch((err: Error) => err.message);

describe("old review pages redirect to /admin/reviews (PLAN §14)", () => {
  it("/admin/photos goes to the photos filter, keeping its query", async () => {
    expect(await visit(photos, {})).toBe("redirect:/admin/reviews?type=photos");
    expect(await visit(photos, { status: "pending", business: ["4", "5"] })).toBe(
      "redirect:/admin/reviews?type=photos&status=pending&business=4&business=5"
    );
  });

  it("/admin/edits goes to the suggested edits filter", async () => {
    expect(await visit(edits, {})).toBe("redirect:/admin/reviews?type=text");
    expect(await visit(edits, { type: "photos", status: "in_review" })).toBe("redirect:/admin/reviews?type=text&status=in_review");
  });
});
