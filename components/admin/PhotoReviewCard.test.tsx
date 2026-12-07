// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { QueuedPhoto } from "@/lib/admin/photos";
import { milestoneSpot, PORTRAIT_SPOT } from "@/lib/photos/model";
import { draftToDecision } from "./PhotoReviewCard";
import PhotoReviewQueue from "./PhotoReviewQueue";

const mocks = vi.hoisted(() => ({ submitPhotoReview: vi.fn() }));

vi.mock("@/lib/auth", () => ({ useToken: () => "admin-token" }));
vi.mock("@/lib/admin/photos", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/photos")>()),
  submitPhotoReview: mocks.submitPhotoReview,
}));

const basic = { id: 10, name: "Sierra Bakes", slug: "sierra-bakes", business_tier: "basic" };
const premium = { id: 20, name: "High Desert Movement", slug: "high-desert-movement-studio", business_tier: "premium" };

function queued(id: number, business: QueuedPhoto["business"], request: Partial<QueuedPhoto> = {}): QueuedPhoto {
  return {
    id,
    business,
    caption: `Photo ${id}`,
    preview_url: null,
    uploaded_at: "2026-12-06T09:00:00Z",
    ...request,
  };
}

function approve(id: number) {
  const card = within(screen.getByRole("listitem", { name: new RegExp(`Photo ${id}$`) }));
  fireEvent.click(card.getByLabelText("Approve"));
  return card;
}

function selectedSpot(card: ReturnType<typeof approve>) {
  return (card.getByLabelText("Placement") as HTMLSelectElement).value;
}

async function submitAll() {
  mocks.submitPhotoReview.mockResolvedValue({ results: [], emails: [] });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^Submit/ }));
  });
  return mocks.submitPhotoReview.mock.calls.at(-1)?.[1];
}

afterEach(() => {
  cleanup();
  mocks.submitPhotoReview.mockReset();
});

describe("PhotoReviewCard: the owner's requested spot", () => {
  it("is shown on the card and pre-selected when approving, and approving sends it", async () => {
    render(
      <PhotoReviewQueue
        photos={[queued(1, basic, { placement: "main" }), queued(2, premium, { placement: "timeline", timeline_slot: 2 })]}
        onReviewed={vi.fn()}
      />
    );
    expect(screen.getByText("Owner asked for: Main photo")).toBeTruthy();
    expect(screen.getByText("Owner asked for: Milestone 2 photo")).toBeTruthy();

    const main = approve(1);
    expect(selectedSpot(main)).toBe("main");
    // Screen readers hear the owner's choice with the select.
    expect(main.getByLabelText("Placement").getAttribute("aria-describedby")).toContain("requested-1");
    const milestone = approve(2);
    expect(selectedSpot(milestone)).toBe("timeline-2");

    expect(await submitAll()).toEqual([
      { photo_id: 1, decision: "approve", placement: "main" },
      { photo_id: 2, decision: "approve", placement: "timeline", timeline_slot: 2 },
    ]);
  });

  it("defaults to the gallery when the owner didn't choose, and offers milestones only for Premium", () => {
    render(<PhotoReviewQueue photos={[queued(1, basic), queued(2, premium)]} onReviewed={vi.fn()} />);
    const plain = approve(1);
    expect(selectedSpot(plain)).toBe("gallery");
    expect(plain.queryByRole("option", { name: /Milestone/ })).toBeNull();
    expect(approve(2).getAllByRole("option", { name: /Milestone/ })).toHaveLength(3);
  });

  it("lets the reviewer choose another spot", async () => {
    render(<PhotoReviewQueue photos={[queued(1, premium, { placement: "timeline", timeline_slot: 1 })]} onReviewed={vi.fn()} />);
    fireEvent.change(approve(1).getByLabelText("Placement"), { target: { value: "portrait" } });
    expect(await submitAll()).toEqual([{ photo_id: 1, decision: "approve", placement: "portrait" }]);
  });

  it("keeps the spot when switching to decline and back", () => {
    render(<PhotoReviewQueue photos={[queued(1, basic, { placement: "portrait" })]} onReviewed={vi.fn()} />);
    const card = approve(1);
    fireEvent.click(card.getByLabelText("Decline"));
    fireEvent.click(card.getByLabelText("Approve"));
    expect(selectedSpot(card)).toBe("portrait");
  });

  it("warns when two photos of one business would take the same milestone", () => {
    render(
      <PhotoReviewQueue
        photos={[queued(1, premium, { placement: "timeline", timeline_slot: 3 }), queued(2, premium, { placement: "timeline", timeline_slot: 3 })]}
        onReviewed={vi.fn()}
      />
    );
    approve(1);
    approve(2);
    expect(screen.getAllByText(/also set as the milestone 3 photo/)).toHaveLength(2);
  });
});

describe("draftToDecision", () => {
  it("sends the milestone only for the timeline, and a trimmed note for a decline", () => {
    expect(draftToDecision(5, { decision: "approve", spot: milestoneSpot(1), note: "" })).toEqual({
      photo_id: 5,
      decision: "approve",
      placement: "timeline",
      timeline_slot: 1,
    });
    expect(draftToDecision(5, { decision: "approve", spot: PORTRAIT_SPOT, note: "" })).toEqual({ photo_id: 5, decision: "approve", placement: "portrait" });
    expect(draftToDecision(5, { decision: "reject", spot: PORTRAIT_SPOT, note: " Too dark. " })).toEqual({ photo_id: 5, decision: "reject", note: "Too dark." });
  });
});

describe("PhotoReviewCard: the photo", () => {
  it("is shown whole, not cropped, so nothing at its edges escapes review", () => {
    render(
      <PhotoReviewQueue
        photos={[queued(3, basic, { preview_url: "https://xyz.supabase.co/storage/v1/object/sign/pending/3.jpg?token=t" })]}
        onReviewed={vi.fn()}
      />
    );
    const image = screen.getByRole("img", { name: /Photo 3$/ });
    expect(image.className).toContain("object-contain");
    expect(image.className).not.toContain("object-cover");
  });
});
