// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReviewQueue } from "@/lib/admin/reviews";
import { ApiError } from "@/lib/api";
import ReviewsPage from "./ReviewsPage";

const mocks = vi.hoisted(() => ({ getReviewQueue: vi.fn(), submitReviewBatch: vi.fn(), rewriteTextEdit: vi.fn(), replace: vi.fn() }));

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
  rewriteTextEdit: mocks.rewriteTextEdit,
}));

const juniper = { id: 12, name: "Juniper Lane", slug: "juniper", status: "approved" };
const comstock = { id: 20, name: "Comstock Clay", slug: "comstock", status: "pending" };
const LIVE = "We restore furniture.";
const EMAIL = "Good news! Your listing is live!";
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
        listing: { submitted_at: "2026-12-03T09:00:00Z", billing_status: "active", text_version: "a1b2c3", approval_message: EMAIL, completeness: { percent: 80, ready_to_submit: true, items: [{ key: "hours", label: "Hours", done: false, required: false, href: "" }] } },
        photos: [],
        text_edits: [],
        waiting_since: "2026-12-03T09:00:00Z",
      },
    ],
    counts: { all: 3, listings: 1, photos: 1, text: 1 },
    can_rewrite: true,
  };
}

const cardOf = (name: string) => within(screen.getByRole("region", { name }));
const ready = () => within(screen.getByRole("region", { name: /^Ready to send/ }));
const editItem = () => within(screen.getByRole("listitem", { name: "Suggested edit: About the business" }));
const photoItem = () => within(screen.getByRole("listitem", { name: "Photo from Juniper Lane: Front" }));
/** A photo's line in Ready to send: whose it is, the spot its owner asked for, and its caption. */
const readyPhoto = (caption: string, spot = "Gallery") => `Photo · Juniper Lane · ${spot} · “${caption}”`;
const click = async (element: HTMLElement) => {
  await act(async () => {
    fireEvent.click(element);
  });
};

/** Approve, then the email as it is. */
async function approveComstock() {
  await click(cardOf("Comstock Clay").getByRole("button", { name: "Approve" }));
  await click(cardOf("Comstock Clay").getByRole("button", { name: "Approve with this email" }));
}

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
    expect(mocks.replace).toHaveBeenCalledWith("/?type=listings", { scroll: false });

    await click(screen.getByRole("button", { name: "Photos (1)" }));
    expect(cardOf("Juniper Lane").queryByRole("listitem", { name: /Suggested edit/ })).toBeNull();
    expect(photoItem().getByText("Front")).toBeTruthy();
  });

  it("shows the owner's edit against the live text, and previews a rewrite", () => {
    expect(editItem().getByText("Live text was changed by an admin after this was suggested.")).toBeTruthy();
    const box = editItem().getByLabelText(/^Text to publish/);
    expect(box).toHaveProperty("value", OWNER);
    expect(editItem().queryByText(/Preview: what publishing changes/)).toBeNull();

    fireEvent.change(box, { target: { value: "We restore furniture by hand." } });
    const preview = editItem().getByText(/Preview: what publishing changes/).parentElement!;
    expect(preview.querySelector("ins")?.textContent).toBe("[added: by hand]");
    expect(editItem().getByText(/^Polished\./)).toBeTruthy();
    expect(editItem().getByRole("button", { name: "Publish polished text" })).toBeTruthy();
  });
});

describe("ReviewsPage: Rewrite with Claude", () => {
  const box = () => editItem().getByLabelText(/^Text to publish/);

  it("puts Claude's version in the box to check, and can undo it", async () => {
    mocks.rewriteTextEdit.mockResolvedValue({ text: "Old chairs get a second life here.", note: "Cut the location." });
    fireEvent.change(editItem().getByLabelText("What should Claude change?"), { target: { value: "Lead with the chairs" } });
    await click(editItem().getByRole("button", { name: "Rewrite with Claude" }));

    expect(mocks.rewriteTextEdit).toHaveBeenCalledWith("admin-token", 100, { text: OWNER, request: "Lead with the chairs" }, expect.any(AbortSignal));
    expect(box()).toHaveProperty("value", "Old chairs get a second life here.");
    expect(editItem().getByText(/Cut the location/)).toBeTruthy();
    // Still waiting: only Publish decides.
    expect(screen.queryByRole("region", { name: /^Ready to send/ })).toBeNull();

    await click(editItem().getByRole("button", { name: "Undo Claude's version" }));
    expect(box()).toHaveProperty("value", OWNER);
  });

  it("holds the text and the decision while Claude writes, and keeps the text if it fails", async () => {
    let fail = (_: Error) => {};
    mocks.rewriteTextEdit.mockReturnValue(new Promise((_, reject) => (fail = reject)));
    await click(editItem().getByRole("button", { name: "Rewrite with Claude" }));
    expect(editItem().getByRole("group").hasAttribute("disabled")).toBe(true);

    await act(async () => fail(new ApiError(502, "The Claude credit has run out.")));
    expect(editItem().getByText("The Claude credit has run out.")).toBeTruthy();
    expect(editItem().getByRole("group").hasAttribute("disabled")).toBe(false);
    expect(box()).toHaveProperty("value", OWNER);
  });

  it("isn't offered until the API has it set up", async () => {
    cleanup();
    mocks.getReviewQueue.mockResolvedValue({ ...queue(), can_rewrite: false });
    await renderPage();
    expect(editItem().queryByRole("button", { name: "Rewrite with Claude" })).toBeNull();
    expect(box()).toBeTruthy();
  });
});

describe("ReviewsPage: deciding moves items to Ready to send", () => {
  it("moves a decided item to Ready and out of the Waiting counts", async () => {
    await approveComstock();

    expect(ready().getByRole("heading", { name: "Ready to send (1)" })).toBeTruthy();
    expect(ready().getByRole("listitem", { name: "Comstock Clay: New listing" }).textContent).toContain("Approved: the listing goes live");
    expect(screen.queryByRole("region", { name: "Comstock Clay" })).toBeNull();
    expect(screen.getByRole("button", { name: "All (2)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "New listings (0)" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Save 1 decision and email owners" })).toHaveLength(2);
    expect(mocks.submitReviewBatch).not.toHaveBeenCalled();
  });

  it("shows the approval email first, and sends it as the admin left it", async () => {
    mocks.submitReviewBatch.mockResolvedValue({ listings: [{ key: 20, ok: true, error: null, code: null }], photos: [], text_edits: [], emails: [] });
    await click(cardOf("Comstock Clay").getByRole("button", { name: "Approve" }));
    expect(screen.queryByRole("region", { name: /^Ready to send/ })).toBeNull();
    const box = cardOf("Comstock Clay").getByLabelText("Email to the owner");
    expect(box).toHaveProperty("value", EMAIL);

    fireEvent.change(box, { target: { value: " " } });
    await click(cardOf("Comstock Clay").getByRole("button", { name: "Approve with this email" }));
    expect(cardOf("Comstock Clay").getByText("Write the email to the owner.")).toBeTruthy();

    const words = `${EMAIL}\n\nCould you send a brighter photo?`;
    fireEvent.change(cardOf("Comstock Clay").getByLabelText("Email to the owner"), { target: { value: words } });
    await click(cardOf("Comstock Clay").getByRole("button", { name: "Approve with this email" }));
    expect(ready().getByRole("listitem", { name: "Comstock Clay: New listing" }).textContent).toContain("Could you send a brighter photo?");

    await click(ready().getByRole("button", { name: "Save 1 decision and email owners" }));
    expect(mocks.submitReviewBatch).toHaveBeenCalledWith("admin-token", {
      listings: [{ business_id: 20, decision: "approve", text_version: "a1b2c3", message: words }],
      photos: [],
      text_edits: [],
    });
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
    const item = ready().getByRole("listitem", { name: readyPhoto("Front") });
    // Not just "Photo": whose, and which spot.
    expect(item.textContent).toContain("Photo · Juniper Lane · Gallery · “Front”");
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

    expect(ready().getByRole("listitem", { name: readyPhoto("Front", "Milestone 2 photo") }).textContent).toContain("Approved as milestone 2 photo");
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
    await click(within(ready().getByRole("listitem", { name: readyPhoto("Front", "Milestone 2 photo") })).getByRole("button", { name: /^Change/ }));

    expect(photoItem().getByLabelText("Placement")).toHaveProperty("value", "timeline-2");
    await act(async () => {
      fireEvent.change(photoItem().getByLabelText("Placement"), { target: { value: "main" } });
    });
    expect(ready().getByRole("listitem", { name: readyPhoto("Front", "Milestone 2 photo") }).textContent).toContain("Approved as main photo");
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
    await approveComstock();
    await click(photoItem().getByLabelText("Approve"));
    fireEvent.change(editItem().getByLabelText(/^Text to publish/), { target: { value: "We restore furniture by hand." } });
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
    expect(ready().getByRole("listitem", { name: readyPhoto("Front") }).textContent).toContain("Approved for the gallery");

    await click(ready().getByRole("button", { name: "Save 3 decisions and email owners" }));

    expect(mocks.submitReviewBatch).toHaveBeenCalledTimes(1);
    expect(mocks.submitReviewBatch).toHaveBeenCalledWith("admin-token", {
      // The versions the admin decided on: the API refuses them if the owner changed anything since.
      listings: [{ business_id: 20, decision: "approve", text_version: "a1b2c3", message: EMAIL }],
      photos: [{ photo_id: 41, decision: "approve", placement: "gallery" }],
      text_edits: [{ id: 100, action: "publish", value: "We restore furniture by hand.", submitted_at: "2026-12-01T09:00:00Z" }],
    });
    const status = within(screen.getByRole("status"));
    expect(status.getByText("Saved. 3 approved.")).toBeTruthy();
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
    expect(status.getByText("Saved. 2 approved.")).toBeTruthy();
    expect(status.getByText("Emailed 1 owner.")).toBeTruthy();
    expect(status.getByText("Couldn't email about Juniper Lane (The email could not be sent. The decisions are saved.).")).toBeTruthy();
    expect(status.getByText(/1 decision wasn't saved/)).toBeTruthy();
    expect(ready().getByRole("heading", { name: "Ready to send (1)" })).toBeTruthy();
    expect(ready().getByText("Not saved: The file is missing.")).toBeTruthy();
  });

  it("keeps Ready decisions and drafted notes through a reload", async () => {
    await approveComstock();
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

    await approveComstock();
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);
  });

  it("says what each kind of no was: sent back, declined, dismissed", async () => {
    mocks.submitReviewBatch.mockResolvedValue({
      listings: [{ key: 20, ok: true, error: null, code: null }],
      photos: [{ photo_id: 41, ok: true, error: null, code: null }],
      text_edits: [{ key: 100, ok: true, error: null, code: null }],
      emails: [],
    });
    await click(cardOf("Comstock Clay").getByRole("button", { name: "Needs changes" }));
    fireEvent.change(cardOf("Comstock Clay").getByLabelText("What should the owner change? (required)"), { target: { value: "Add your hours." } });
    await click(cardOf("Comstock Clay").getByRole("button", { name: "Send back with this note" }));
    await click(photoItem().getByLabelText("Decline"));
    fireEvent.change(photoItem().getByLabelText("Note to the owner (required)"), { target: { value: "Too dark." } });
    await click(screen.getByRole("button", { name: "Decline with this note" }));
    await click(editItem().getByRole("button", { name: "Dismiss" }));
    fireEvent.change(editItem().getByLabelText("Reason for the owner (required)"), { target: { value: "Keep it about the shop." } });
    await click(editItem().getByRole("button", { name: "Dismiss with this reason" }));

    await click(ready().getByRole("button", { name: "Save 3 decisions and email owners" }));

    expect(within(screen.getByRole("status")).getByText("Saved. 1 sent back, 1 declined, 1 dismissed.")).toBeTruthy();
  });

  it("counts what the chosen filter shows in the Waiting heading", async () => {
    expect(screen.getByRole("heading", { name: "Waiting (3)" })).toBeTruthy();
    await click(screen.getByRole("button", { name: "Photos (1)" }));
    expect(screen.getByRole("heading", { name: "Waiting (1)" })).toBeTruthy();
  });

  it("names no person and promises no time", () => {
    // Times on the page are when things were sent in ("3 days ago"), never promises.
    expect(document.body.textContent).not.toMatch(/Tessa|within|as soon as|by tomorrow/i);
  });
});

describe("ReviewsPage: something changed after the page opened", () => {
  const refused = (overrides: Partial<{ listings: unknown[]; photos: unknown[]; text_edits: unknown[] }>) => ({
    listings: [],
    photos: [],
    text_edits: [],
    emails: [],
    ...overrides,
  });

  /** The page reloaded (sessionStorage kept) with the queue now as `next`. */
  async function reloadWith(next: ReviewQueue) {
    cleanup();
    mocks.getReviewQueue.mockResolvedValue(next);
    await renderPage();
  }

  it("shows a refused listing's reason on it, keeps the other decisions saved, and reloads on request", async () => {
    mocks.submitReviewBatch.mockResolvedValue(
      refused({
        listings: [{ key: 20, ok: false, code: "LISTING_CHANGED", error: "This listing changed after you opened it. Reload to see the latest." }],
        photos: [{ photo_id: 41, ok: true, error: null, code: null }],
      })
    );
    await approveComstock();
    await click(photoItem().getByLabelText("Approve"));
    await click(ready().getByRole("button", { name: "Save 2 decisions and email owners" }));

    const item = within(ready().getByRole("listitem", { name: "Comstock Clay: New listing" }));
    expect(item.getByText("Not saved: This listing changed after you opened it. Reload to see the latest.")).toBeTruthy();
    expect(ready().queryByRole("listitem", { name: readyPhoto("Front") })).toBeNull();

    // Reload reads the queue again: the listing's words changed, so its approval waits again with a notice.
    const changed = queue();
    changed.cards = changed.cards.filter((card) => card.business.id === 20);
    changed.cards[0].listing!.text_version = "d4e5f6";
    mocks.getReviewQueue.mockResolvedValue(changed);
    await click(item.getByRole("button", { name: /^Reload/ }));

    expect(mocks.getReviewQueue).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("region", { name: /^Ready to send/ })).toBeNull();
    expect(cardOf("Comstock Clay").getByText("This listing changed after you decided. Check the full listing again, then decide.")).toBeTruthy();

    // Approving again is a decision on the listing as it is now.
    mocks.submitReviewBatch.mockClear();
    mocks.submitReviewBatch.mockResolvedValue(refused({ listings: [{ key: 20, ok: true, error: null, code: null }] }));
    await approveComstock();
    await click(ready().getByRole("button", { name: "Save 1 decision and email owners" }));
    expect(mocks.submitReviewBatch).toHaveBeenCalledWith("admin-token", {
      listings: [{ business_id: 20, decision: "approve", text_version: "d4e5f6", message: EMAIL }],
      photos: [],
      text_edits: [],
    });
  });

  it("drops a photo another admin decided once the queue is read again", async () => {
    mocks.submitReviewBatch.mockResolvedValue(
      refused({ photos: [{ photo_id: 41, ok: false, code: "PHOTO_ALREADY_REVIEWED", error: "This photo was reviewed somewhere else (another tab or another admin) after you opened this page. Reload to see where it is now." }] })
    );
    await click(photoItem().getByLabelText("Approve"));
    await click(ready().getByRole("button", { name: "Save 1 decision and email owners" }));
    const item = within(ready().getByRole("listitem", { name: readyPhoto("Front") }));
    expect(item.getByText(/Not saved: This photo was reviewed somewhere else/)).toBeTruthy();

    const decided = queue();
    decided.cards[0].photos = [];
    mocks.getReviewQueue.mockResolvedValue(decided);
    expect(within(screen.getByRole("status")).getByText(/1 decision wasn't saved/)).toBeTruthy();
    await click(item.getByRole("button", { name: /^Reload/ }));

    expect(screen.queryByRole("listitem", { name: /Photo from Juniper Lane/ })).toBeNull();
    expect(screen.queryByRole("region", { name: /^Ready to send/ })).toBeNull();
    // Nothing is back in Ready any more, so the status stops saying so.
    expect(screen.getByRole("status").textContent).not.toMatch(/wasn't saved|back in Ready/);
  });

  it("says it is reloading, not saving, and saves nothing until the queue is back", async () => {
    mocks.submitReviewBatch.mockResolvedValue(
      refused({ photos: [{ photo_id: 41, ok: false, code: "PHOTO_ALREADY_REVIEWED", error: "This photo was reviewed somewhere else (another tab or another admin) after you opened this page. Reload to see where it is now." }] })
    );
    await click(photoItem().getByLabelText("Approve"));
    await click(ready().getByRole("button", { name: "Save 1 decision and email owners" }));

    let answer: (value: ReturnType<typeof queue>) => void = () => {};
    mocks.getReviewQueue.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await click(ready().getByRole("button", { name: /^Reload/ }));

    const buttons = screen.getAllByRole("button", { name: "Reloading…" });
    expect(buttons).toHaveLength(2); // the Ready list's and the sticky bar's
    expect(buttons.every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
    expect(screen.queryByRole("button", { name: "Saving…" })).toBeNull();

    await act(async () => answer(queue()));
    expect(screen.queryByRole("button", { name: "Reloading…" })).toBeNull();
    expect(mocks.submitReviewBatch).toHaveBeenCalledTimes(1);
  });

  it("offers no reload for a refusal that isn't about a change elsewhere", async () => {
    mocks.submitReviewBatch.mockResolvedValue(refused({ photos: [{ photo_id: 41, ok: false, code: null, error: "The file is missing." }] }));
    await click(photoItem().getByLabelText("Approve"));
    await click(ready().getByRole("button", { name: "Save 1 decision and email owners" }));
    expect(ready().queryByRole("button", { name: /^Reload/ })).toBeNull();
  });

  it("keeps a rewrite of words the owner changed since, flagged, out of Ready, and sends their new version once decided again", async () => {
    fireEvent.change(editItem().getByLabelText(/^Text to publish/), { target: { value: "We restore furniture by hand." } });
    await click(editItem().getByRole("button", { name: "Publish polished text" }));
    expect(ready().getByRole("listitem", { name: "Juniper Lane: About the business" })).toBeTruthy();

    const newer = queue();
    newer.cards[0].text_edits[0] = { ...newer.cards[0].text_edits[0], owner_value: "We restore old furniture and lamps.", submitted_at: "2026-12-05T08:00:00Z" };
    await reloadWith(newer);

    expect(screen.queryByRole("listitem", { name: "Juniper Lane: About the business" })).toBeNull();
    expect(editItem().getByText(/The owner changed this text after you started/)).toBeTruthy();
    expect(editItem().getByLabelText(/^Text to publish/)).toHaveProperty("value", "We restore furniture by hand.");

    mocks.submitReviewBatch.mockResolvedValue(refused({ text_edits: [{ key: 100, ok: true, error: null, code: null }] }));
    await click(editItem().getByRole("button", { name: "Publish polished text" }));
    await click(ready().getByRole("button", { name: "Save 1 decision and email owners" }));
    expect(mocks.submitReviewBatch).toHaveBeenCalledWith("admin-token", {
      listings: [],
      photos: [],
      text_edits: [{ id: 100, action: "publish", value: "We restore furniture by hand.", submitted_at: "2026-12-05T08:00:00Z" }],
    });
  });

  it("sends a draft started on the owner's older words with that older version (the API then refuses it)", async () => {
    // A rewrite started, not yet decided; the page then loads newer words: flagged, never silently re-based.
    fireEvent.change(editItem().getByLabelText(/^Text to publish/), { target: { value: "We restore furniture by hand." } });
    const newer = queue();
    newer.cards[0].text_edits[0] = { ...newer.cards[0].text_edits[0], submitted_at: "2026-12-05T08:00:00Z" };
    await reloadWith(newer);
    expect(editItem().getByText(/The owner changed this text after you started/)).toBeTruthy();
  });

  it("restores a listing decision saved before versions were kept as changed since", async () => {
    cleanup();
    window.sessionStorage.setItem(
      "clf_draft:admin-reviews",
      JSON.stringify({ drafts: { listings: { 20: { decision: "approve", note: "" } }, photos: {}, text: {} }, ready: ["listing:20"] })
    );
    await renderPage();
    expect(screen.queryByRole("region", { name: /^Ready to send/ })).toBeNull();
    expect(cardOf("Comstock Clay").getByText(/This listing changed after you decided/)).toBeTruthy();
  });
});

describe("ReviewsPage: two photos for one spot", () => {
  async function renderTwoPhotos() {
    cleanup();
    const two = queue();
    const [photo] = two.cards[0].photos;
    two.cards[0].photos = [photo, { ...photo, id: 42, caption: "Counter" }];
    mocks.getReviewQueue.mockResolvedValue(two);
    await renderPage();
  }
  const counterItem = () => within(screen.getByRole("listitem", { name: "Photo from Juniper Lane: Counter" }));

  /** Approve (to Ready, in the owner's spot), Change, then choose `spot`. */
  async function approveAs(item: () => ReturnType<typeof within>, caption: string, spot: string) {
    await click(item().getByLabelText("Approve"));
    await click(within(ready().getByRole("listitem", { name: readyPhoto(caption) })).getByRole("button", { name: /^Change/ }));
    await act(async () => {
      fireEvent.change(item().getByLabelText("Placement"), { target: { value: spot } });
    });
  }

  it("keeps the second photo for the main spot waiting, with the warning, until one changes", async () => {
    await renderTwoPhotos();
    await approveAs(photoItem, "Front", "main");
    expect(ready().getByRole("listitem", { name: readyPhoto("Front") }).textContent).toContain("Approved as main photo");

    await approveAs(counterItem, "Counter", "main");

    expect(counterItem().getByText(/Another photo of this business is also set as the main photo/)).toBeTruthy();
    expect(ready().queryByRole("listitem", { name: readyPhoto("Counter") })).toBeNull();
    expect(ready().getByRole("heading", { name: "Ready to send (1)" })).toBeTruthy();

    // Choosing the gallery instead sends it to Ready.
    await act(async () => {
      fireEvent.change(counterItem().getByLabelText("Placement"), { target: { value: "gallery" } });
    });
    expect(ready().getByRole("listitem", { name: readyPhoto("Counter") }).textContent).toContain("Approved for the gallery");
  });

  it("never sends two photos for one spot, even restored to Ready together", async () => {
    cleanup();
    const main = { decision: "approve", spot: { placement: "main", slot: null }, note: "" };
    window.sessionStorage.setItem(
      "clf_draft:admin-reviews",
      JSON.stringify({ drafts: { listings: {}, photos: { 41: main, 42: main }, text: {} }, ready: ["photo:41", "photo:42"] })
    );
    const two = queue();
    const [photo] = two.cards[0].photos;
    two.cards[0].photos = [photo, { ...photo, id: 42, caption: "Counter" }];
    mocks.getReviewQueue.mockResolvedValue(two);
    await renderPage();

    await click(ready().getByRole("button", { name: "Save 2 decisions and email owners" }));

    expect(mocks.submitReviewBatch).not.toHaveBeenCalled();
    expect(within(screen.getByRole("status")).getByText(/Two photos of one business are set for the same location/)).toBeTruthy();
    expect(within(ready().getByRole("listitem", { name: readyPhoto("Counter") })).getByText(/Not saved: Another photo of this business/)).toBeTruthy();
  });
});
