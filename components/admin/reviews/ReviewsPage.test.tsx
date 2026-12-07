// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReviewQueue } from "@/lib/admin/reviews";
import ReviewsPage from "./ReviewsPage";

const mocks = vi.hoisted(() => ({ getReviewQueue: vi.fn(), submitReviewBatch: vi.fn(), replace: vi.fn() }));

vi.mock("@/lib/auth", () => ({
  useToken: () => "admin-token",
  // useApiResource follows who is signed in.
  useAuth: () => ({ user: { user_id: "admin-1", access_token: "admin-token" } }),
}));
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
const ready = () => within(screen.getByRole("region", { name: /^Ready to send/ }));
const editItem = () => within(screen.getByRole("listitem", { name: "Suggested edit: About the business" }));
const photoItem = () => within(screen.getByRole("listitem", { name: "Photo from Juniper Lane: Front" }));
const click = async (element: HTMLElement) => {
  await act(async () => {
    fireEvent.click(element);
  });
};

async function renderPage() {
  await act(async () => {
    render(<ReviewsPage />);
  });
}

beforeEach(async () => {
  window.sessionStorage.clear();
  mocks.getReviewQueue.mockResolvedValue(queue());
  await renderPage();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ReviewsPage: the Waiting list", () => {
  it("shows one card per business, oldest first, with what's waiting in each filter", () => {
    expect(screen.getAllByRole("region", { name: /Juniper Lane|Comstock Clay/ }).map((region) => region.getAttribute("aria-labelledby"))).toEqual([
      "review-card-12",
      "review-card-20",
    ]);
    expect(screen.getByRole("button", { name: "All (3)" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "New listings (1)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Suggested edits (1)" })).toBeTruthy();
    expect(cardOf("Comstock Clay").getByText(/80% complete · missing Hours/)).toBeTruthy();
    expect(screen.queryByRole("region", { name: /^Ready to send/ })).toBeNull();
  });

  it("filters by kind and keeps the filter in the address", async () => {
    await click(screen.getByRole("button", { name: "New listings (1)" }));
    expect(screen.queryByRole("region", { name: "Juniper Lane" })).toBeNull();
    expect(mocks.replace).toHaveBeenCalledWith("/admin/reviews?type=listings", { scroll: false });

    await click(screen.getByRole("button", { name: "Photos (1)" }));
    expect(cardOf("Juniper Lane").queryByRole("listitem", { name: /Suggested edit/ })).toBeNull();
    expect(photoItem().getByText("Front")).toBeTruthy();
  });

  it("shows the owner's edit against the live text, and previews a rewrite", () => {
    expect(editItem().getByText("Live text was changed by an admin after this was suggested.")).toBeTruthy();
    const box = editItem().getByLabelText("Text to publish");
    expect(box).toHaveProperty("value", OWNER);
    expect(editItem().queryByText(/Preview: what publishing changes/)).toBeNull();

    fireEvent.change(box, { target: { value: "We restore furniture by hand." } });
    const preview = editItem().getByText(/Preview: what publishing changes/).parentElement!;
    expect(preview.querySelector("ins")?.textContent).toBe("[added: by hand]");
    expect(editItem().getByText(/^Polished\./)).toBeTruthy();
    expect(editItem().getByRole("button", { name: "Publish polished text" })).toBeTruthy();
  });
});

describe("ReviewsPage: deciding moves items to Ready to send", () => {
  it("moves a decided item to Ready and out of the Waiting counts", async () => {
    await click(cardOf("Comstock Clay").getByRole("button", { name: "Approve" }));

    expect(ready().getByRole("heading", { name: "Ready to send (1)" })).toBeTruthy();
    expect(ready().getByRole("listitem", { name: "Comstock Clay: New listing" }).textContent).toContain("Approved: the listing goes live");
    expect(screen.queryByRole("region", { name: "Comstock Clay" })).toBeNull();
    expect(screen.getByRole("button", { name: "All (2)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "New listings (0)" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Save 1 decision and email owners" })).toHaveLength(2);
    expect(mocks.submitReviewBatch).not.toHaveBeenCalled();
  });

  it("never moves a decline without a note: the note shows why", async () => {
    await click(photoItem().getByLabelText("Decline"));
    await click(screen.getByRole("button", { name: "Decline with this note" }));

    expect(screen.queryByRole("region", { name: /^Ready to send/ })).toBeNull();
    expect(photoItem().getByText("Write a note so the owner knows what to change.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Photos (1)" })).toBeTruthy();
  });

  it("needs a note to send a listing back, and a reason to dismiss", async () => {
    await click(cardOf("Comstock Clay").getByRole("button", { name: "Needs changes" }));
    await click(cardOf("Comstock Clay").getByRole("button", { name: "Send back with this note" }));
    expect(cardOf("Comstock Clay").getByText("Write a note so the owner knows what to change.")).toBeTruthy();

    await click(editItem().getByRole("button", { name: "Dismiss" }));
    await click(editItem().getByRole("button", { name: "Dismiss with this reason" }));
    expect(editItem().getByText("Write a reason for the owner.")).toBeTruthy();
    expect(screen.queryByRole("region", { name: /^Ready to send/ })).toBeNull();
  });

  it("Change puts an item back in Waiting with its decision and note", async () => {
    await click(photoItem().getByLabelText("Decline"));
    fireEvent.change(photoItem().getByLabelText("Note to the owner (required)"), { target: { value: "Too dark." } });
    await click(screen.getByRole("button", { name: "Decline with this note" }));
    const item = ready().getByRole("listitem", { name: "Juniper Lane: Photo: Front" });
    expect(item.textContent).toContain("Not approved");
    expect(item.textContent).toContain("Too dark.");
    expect(screen.getByRole("button", { name: "Photos (0)" })).toBeTruthy();

    await click(within(item).getByRole("button", { name: /^Change/ }));

    expect(screen.queryByRole("region", { name: /^Ready to send/ })).toBeNull();
    expect(photoItem().getByLabelText("Decline")).toHaveProperty("checked", true);
    expect(photoItem().getByLabelText("Note to the owner (required)")).toHaveProperty("value", "Too dark.");
  });
});

describe("ReviewsPage: photo spots", () => {
  /** Juniper Lane on Premium, its owner asking for milestone 2. */
  async function renderMilestoneRequest() {
    cleanup();
    const premium = queue();
    const [photo] = premium.cards[0].photos;
    premium.cards[0].photos = [{ ...photo, business: { ...photo.business, business_tier: "premium" }, placement: "timeline", timeline_slot: 2 }];
    mocks.getReviewQueue.mockResolvedValue(premium);
    await renderPage();
  }

  it("approves into the spot the owner asked for, milestone included, and sends it", async () => {
    await renderMilestoneRequest();
    mocks.submitReviewBatch.mockResolvedValue({ listings: [], photos: [{ photo_id: 41, ok: true, error: null }], text_edits: [], emails: [] });

    expect(photoItem().getByText("Owner asked for: Milestone 2 photo")).toBeTruthy();
    await click(photoItem().getByLabelText("Approve"));

    expect(ready().getByRole("listitem", { name: "Juniper Lane: Photo: Front" }).textContent).toContain("Approved as milestone 2 photo");
    await click(ready().getByRole("button", { name: "Save 1 decision and email owners" }));
    expect(mocks.submitReviewBatch).toHaveBeenCalledWith("admin-token", {
      listings: [],
      photos: [{ photo_id: 41, decision: "approve", placement: "timeline", timeline_slot: 2 }],
      text_edits: [],
    });
  });

  it("Change keeps the chosen spot, and choosing another sends the photo back to Ready", async () => {
    await renderMilestoneRequest();
    await click(photoItem().getByLabelText("Approve"));
    await click(within(ready().getByRole("listitem", { name: "Juniper Lane: Photo: Front" })).getByRole("button", { name: /^Change/ }));

    expect(photoItem().getByLabelText("Placement")).toHaveProperty("value", "timeline-2");
    await act(async () => {
      fireEvent.change(photoItem().getByLabelText("Placement"), { target: { value: "main" } });
    });
    expect(ready().getByRole("listitem", { name: "Juniper Lane: Photo: Front" }).textContent).toContain("Approved as main photo");
  });

  it("drops a photo decision saved before photo spots, so the photo waits again", async () => {
    cleanup();
    window.sessionStorage.setItem(
      "clf_draft:admin-reviews",
      JSON.stringify({ drafts: { listings: {}, photos: { 41: { decision: "approve", placement: "gallery", note: "" } }, text: {} }, ready: ["photo:41"] })
    );
    await renderPage();

    expect(screen.queryByRole("region", { name: /^Ready to send/ })).toBeNull();
    expect(photoItem().getByLabelText("Approve")).toHaveProperty("checked", false);
  });
});

describe("ReviewsPage: saving", () => {
  async function decideAll() {
    await click(cardOf("Comstock Clay").getByRole("button", { name: "Approve" }));
    await click(photoItem().getByLabelText("Approve"));
    fireEvent.change(editItem().getByLabelText("Text to publish"), { target: { value: "We restore furniture by hand." } });
    await click(editItem().getByRole("button", { name: "Publish polished text" }));
  }

  it("sends every Ready decision in one batch, then empties Ready", async () => {
    mocks.submitReviewBatch.mockResolvedValue({
      listings: [{ key: 20, ok: true, error: null }],
      photos: [{ photo_id: 41, ok: true, error: null }],
      text_edits: [{ key: 100, ok: true, error: null }],
      emails: [{ business_id: 20, sent: true, error: null }, { business_id: 12, sent: true, error: null }],
    });
    await decideAll();
    expect(ready().getByRole("listitem", { name: "Juniper Lane: About the business" }).textContent).toContain("Publish edit to About the business (polished)");
    expect(ready().getByRole("listitem", { name: "Juniper Lane: Photo: Front" }).textContent).toContain("Approved for the gallery");

    await click(ready().getByRole("button", { name: "Save 3 decisions and email owners" }));

    expect(mocks.submitReviewBatch).toHaveBeenCalledTimes(1);
    expect(mocks.submitReviewBatch).toHaveBeenCalledWith("admin-token", {
      listings: [{ business_id: 20, decision: "approve" }],
      photos: [{ photo_id: 41, decision: "approve", placement: "gallery" }],
      text_edits: [{ id: 100, action: "publish", value: "We restore furniture by hand.", submitted_at: "2026-12-01T09:00:00Z" }],
    });
    const status = within(screen.getByRole("status"));
    expect(status.getByText("Saved. 3 approved, 0 not approved.")).toBeTruthy();
    expect(status.getByText("Emailed 2 owners.")).toBeTruthy();
    expect(screen.queryByRole("region", { name: /^Ready to send/ })).toBeNull();
    expect(screen.getByText("Nothing is waiting for a decision.")).toBeTruthy();
    expect(JSON.parse(window.sessionStorage.getItem("clf_draft:admin-reviews") ?? "{}").ready).toEqual([]);
  });

  it("puts a decision the API refused back in Ready, with the reason", async () => {
    mocks.submitReviewBatch.mockResolvedValue({
      listings: [{ key: 20, ok: true, error: null }],
      photos: [{ photo_id: 41, ok: false, error: "The file is missing." }],
      text_edits: [{ key: 100, ok: true, error: null }],
      emails: [{ business_id: 20, sent: true, error: null }, { business_id: 12, sent: false, error: "The email could not be sent. The decisions are saved." }],
    });
    await decideAll();
    await click(ready().getByRole("button", { name: "Save 3 decisions and email owners" }));

    const status = within(screen.getByRole("status"));
    expect(status.getByText("Saved. 2 approved, 0 not approved.")).toBeTruthy();
    expect(status.getByText("Emailed 1 owner.")).toBeTruthy();
    expect(status.getByText("Couldn't email about Juniper Lane (The email could not be sent. The decisions are saved.).")).toBeTruthy();
    expect(status.getByText(/1 decision wasn't saved/)).toBeTruthy();
    expect(ready().getByRole("heading", { name: "Ready to send (1)" })).toBeTruthy();
    expect(ready().getByText("Not saved: The file is missing.")).toBeTruthy();
  });

  it("keeps Ready decisions and drafted notes through a reload", async () => {
    await click(cardOf("Comstock Clay").getByRole("button", { name: "Approve" }));
    await click(editItem().getByRole("button", { name: "Dismiss" }));
    fireEvent.change(editItem().getByLabelText("Reason for the owner (required)"), { target: { value: "Please keep it about" } });

    cleanup();
    await renderPage();

    expect(ready().getByRole("listitem", { name: "Comstock Clay: New listing" })).toBeTruthy();
    expect(editItem().getByLabelText("Reason for the owner (required)")).toHaveProperty("value", "Please keep it about");
  });

  it("warns before leaving while decisions are waiting to be saved", async () => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);

    await click(cardOf("Comstock Clay").getByRole("button", { name: "Approve" }));
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);
  });

  it("names no person and promises no time", () => {
    // Times on the page are when things were sent in ("3 days ago"), never promises.
    expect(document.body.textContent).not.toMatch(/Tessa|within|as soon as|by tomorrow/i);
  });
});
