// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReviewQueue } from "@/lib/admin/reviews";
import ReviewsPage from "./ReviewsPage";

const mocks = vi.hoisted(() => ({ getReviewQueue: vi.fn(), submitReviewBatch: vi.fn(), replace: vi.fn() }));

vi.mock("@/lib/auth", () => ({ useToken: () => "admin-token" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace }) }));
vi.mock("@/lib/admin/reviews", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/reviews")>()),
  getReviewQueue: mocks.getReviewQueue,
  submitReviewBatch: mocks.submitReviewBatch,
}));

const juniper = { id: 12, name: "Juniper Lane", slug: "juniper", status: "approved" };
const comstock = { id: 20, name: "Comstock Clay", slug: "comstock", status: "pending" };
const LIVE = "We restore furniture.";
const OWNER = "We restore old furniture by hand in Reno.";

function queue(): ReviewQueue {
  return {
    cards: [
      {
        business: juniper,
        listing: null,
        photos: [{ id: 41, business: { id: 12, name: "Juniper Lane", slug: "juniper" }, preview_url: null, caption: "Front", uploaded_at: "2026-12-04T09:00:00Z" }],
        text_edits: [
          { id: 100, field: "description", kind: "change", live_value: LIVE, owner_value: OWNER, submitted_at: "2026-12-01T09:00:00Z", admin_changed_live_at: "2026-12-02T09:00:00Z" },
        ],
        waiting_since: "2026-12-01T09:00:00Z",
      },
      {
        business: comstock,
        listing: { submitted_at: "2026-12-03T09:00:00Z", billing_status: "active", completeness: { percent: 80, ready_to_submit: true, items: [{ key: "hours", label: "Hours", done: false, required: false, href: "" }] } },
        photos: [],
        text_edits: [],
        waiting_since: "2026-12-03T09:00:00Z",
      },
    ],
    counts: { all: 3, listings: 1, photos: 1, text: 1 },
  };
}

const cardOf = (name: string) => within(screen.getByRole("region", { name }));
const click = async (element: HTMLElement) => {
  await act(async () => {
    fireEvent.click(element);
  });
};
const submitButton = () => screen.getByRole("button", { name: /^Submit/ });

beforeEach(async () => {
  mocks.getReviewQueue.mockResolvedValue(queue());
  await act(async () => {
    render(<ReviewsPage />);
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ReviewsPage", () => {
  it("shows one card per business, oldest first, with the filter counts", () => {
    expect(screen.getAllByRole("region").map((region) => region.getAttribute("aria-labelledby"))).toEqual(["review-card-12", "review-card-20"]);
    expect(screen.getByRole("button", { name: "All (3)" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "New listings (1)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Suggested edits (1)" })).toBeTruthy();
    expect(cardOf("Comstock Clay").getByText(/80% complete · missing Hours/)).toBeTruthy();
  });

  it("filters by kind and keeps the filter in the address", async () => {
    await click(screen.getByRole("button", { name: "New listings (1)" }));
    expect(screen.getAllByRole("region")).toHaveLength(1);
    expect(screen.queryByText("Juniper Lane")).toBeNull();
    expect(mocks.replace).toHaveBeenCalledWith("/admin/reviews?type=listings", { scroll: false });

    await click(screen.getByRole("button", { name: "Photos (1)" }));
    expect(cardOf("Juniper Lane").queryByRole("listitem", { name: /Suggested edit/ })).toBeNull();
    expect(cardOf("Juniper Lane").getByRole("listitem", { name: "Photo from Juniper Lane: Front" })).toBeTruthy();
  });

  it("shows the owner's edit against the live text, and previews a rewrite", () => {
    const edit = within(screen.getByRole("listitem", { name: "Suggested edit: About the business" }));
    expect(edit.getByText("Live text was changed by an admin after this was suggested.")).toBeTruthy();
    const box = edit.getByLabelText("Text to publish");
    expect(box).toHaveProperty("value", OWNER);

    fireEvent.change(box, { target: { value: "We restore furniture by hand." } });
    const preview = edit.getByText(/Preview: what publishing changes/).parentElement!;
    expect(preview.querySelector("ins")?.textContent).toBe("[added: by hand]");
    expect(edit.getByText(/^Polished\./)).toBeTruthy();
    expect(edit.getByRole("button", { name: "Use the owner's words" })).toBeTruthy();
  });

  it("needs a note to send a listing back, and a reason to dismiss, before anything is sent", async () => {
    await click(cardOf("Comstock Clay").getByLabelText("Needs changes"));
    const edit = within(screen.getByRole("listitem", { name: "Suggested edit: About the business" }));
    await click(edit.getByLabelText("Dismiss"));
    await click(submitButton());

    expect(mocks.submitReviewBatch).not.toHaveBeenCalled();
    expect(cardOf("Comstock Clay").getByText("Write a note so the owner knows what to change.")).toBeTruthy();
    expect(edit.getByText("Write a reason for the owner.")).toBeTruthy();
  });

  it("sends every decision in one batch, then drops what was saved and keeps what wasn't", async () => {
    mocks.submitReviewBatch.mockResolvedValue({
      listings: [{ key: 20, ok: true, error: null }],
      photos: [{ photo_id: 41, ok: false, error: "The file is missing." }],
      text_edits: [{ key: 100, ok: true, error: null }],
      emails: [{ business_id: 20, sent: true, error: null }, { business_id: 12, sent: true, error: null }],
    });

    await click(cardOf("Comstock Clay").getByLabelText("Approve"));
    await click(cardOf("Juniper Lane").getByLabelText("Approve"));
    const edit = within(screen.getByRole("listitem", { name: "Suggested edit: About the business" }));
    fireEvent.change(edit.getByLabelText("Text to publish"), { target: { value: "We restore furniture by hand." } });
    await click(edit.getByLabelText("Publish"));
    expect(submitButton().textContent).toBe("Submit 3 decisions");
    await click(submitButton());

    expect(mocks.submitReviewBatch).toHaveBeenCalledTimes(1);
    expect(mocks.submitReviewBatch).toHaveBeenCalledWith("admin-token", {
      listings: [{ business_id: 20, decision: "approve" }],
      photos: [{ photo_id: 41, decision: "approve", placement: "gallery" }],
      text_edits: [{ id: 100, action: "publish", value: "We restore furniture by hand.", submitted_at: "2026-12-01T09:00:00Z" }],
    });

    const status = within(screen.getByRole("status"));
    expect(status.getByText("1 listing approved.")).toBeTruthy();
    expect(status.getByText("1 edit: 1 published (1 polished), 0 dismissed.")).toBeTruthy();
    expect(status.getByText("Emailed the owners of Comstock Clay, Juniper Lane.")).toBeTruthy();
    expect(status.getByText(/1 decision wasn't saved/)).toBeTruthy();

    expect(screen.queryByText("Comstock Clay")).toBeNull();
    expect(screen.queryByRole("listitem", { name: "Suggested edit: About the business" })).toBeNull();
    expect(cardOf("Juniper Lane").getByText("Not saved: The file is missing.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "All (1)" })).toBeTruthy();
    expect(submitButton().textContent).toBe("Submit 1 decision");
  });

  it("names no person and promises no time", () => {
    // Times on the page are when things were sent in ("3 days ago"), never promises.
    expect(document.body.textContent).not.toMatch(/Tessa|within|as soon as|by tomorrow/i);
  });
});
