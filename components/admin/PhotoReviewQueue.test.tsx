// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { QueuedPhoto } from "@/lib/admin/photos";
import PhotoReviewQueue, { NOTE_REQUIRED } from "./PhotoReviewQueue";

const mocks = vi.hoisted(() => ({ submitPhotoReview: vi.fn() }));

vi.mock("@/lib/auth", () => ({ useToken: () => "admin-token" }));
vi.mock("@/lib/admin/photos", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/photos")>()),
  submitPhotoReview: mocks.submitPhotoReview,
}));

const bakery = { id: 10, name: "Sierra Bakes", slug: "sierra-bakes" };
const hardware = { id: 20, name: "Washoe Hardware", slug: "washoe-hardware" };

function queued(id: number, business: QueuedPhoto["business"], caption: string): QueuedPhoto {
  return { id, business, caption, preview_url: `https://example.test/signed/${id}.jpg`, uploaded_at: "2026-12-06T09:00:00Z" };
}

const photos = [
  queued(1, bakery, "Front window"),
  queued(2, bakery, "Dark corner"),
  queued(3, hardware, "Paint aisle"),
];

function card(name: RegExp) {
  return within(screen.getByRole("listitem", { name }));
}

async function submit(label: RegExp) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: label }));
  });
}

let onReviewed: Mock<(photoIds: number[]) => void>;

beforeEach(() => {
  onReviewed = vi.fn<(photoIds: number[]) => void>();
  render(<PhotoReviewQueue photos={photos} onReviewed={onReviewed} />);
});

afterEach(cleanup);

describe("PhotoReviewQueue", () => {
  it("collects decisions and sends them all in one request", async () => {
    mocks.submitPhotoReview.mockResolvedValue({
      results: [
        { photo_id: 1, ok: true, error: null },
        { photo_id: 2, ok: true, error: null },
        { photo_id: 3, ok: true, error: null },
      ],
      emails: [
        { business_id: 10, sent: true, error: null },
        { business_id: 20, sent: true, error: null },
      ],
    });

    const front = card(/Front window/);
    fireEvent.click(front.getByLabelText("Approve"));
    fireEvent.change(front.getByLabelText("Placement"), { target: { value: "main" } });

    const dark = card(/Dark corner/);
    fireEvent.click(dark.getByLabelText("Decline"));
    fireEvent.change(dark.getByLabelText("Note to the owner (required)"), { target: { value: "Too dark." } });

    fireEvent.click(card(/Paint aisle/).getByLabelText("Approve")); // defaults to the gallery

    expect(mocks.submitPhotoReview).not.toHaveBeenCalled(); // nothing is saved until submit
    await submit(/Submit 3 decisions/);

    expect(mocks.submitPhotoReview).toHaveBeenCalledTimes(1);
    expect(mocks.submitPhotoReview).toHaveBeenCalledWith("admin-token", [
      { photo_id: 1, decision: "approve", placement: "main" },
      { photo_id: 2, decision: "reject", note: "Too dark." },
      { photo_id: 3, decision: "approve", placement: "gallery" },
    ]);
    expect(onReviewed).toHaveBeenCalledWith([1, 2, 3]);
    expect(screen.getByRole("heading", { name: "Saved: 2 approved, 1 declined." })).toBeTruthy();
    expect(screen.getByText("Emailed the owner of Sierra Bakes, Washoe Hardware.")).toBeTruthy();
  });

  it("won't submit a decline without a note, and takes you to the empty note", async () => {
    fireEvent.click(card(/Dark corner/).getByLabelText("Decline"));
    await submit(/Submit 1 decision/);

    expect(mocks.submitPhotoReview).not.toHaveBeenCalled();
    const note = card(/Dark corner/).getByLabelText("Note to the owner (required)");
    expect(note.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(note);
    expect(screen.getAllByText(NOTE_REQUIRED, { exact: false }).length).toBeGreaterThan(0);
  });

  it("keeps a decision the API didn't save, with the reason", async () => {
    mocks.submitPhotoReview.mockResolvedValue({
      results: [
        { photo_id: 1, ok: true, error: null },
        { photo_id: 3, ok: false, error: "The file is missing from storage." },
      ],
      emails: [],
    });
    fireEvent.click(card(/Front window/).getByLabelText("Approve"));
    fireEvent.click(card(/Paint aisle/).getByLabelText("Approve"));
    await submit(/Submit 2 decisions/);

    expect(onReviewed).toHaveBeenCalledWith([1]);
    expect(card(/Paint aisle/).getByText("Not saved: The file is missing from storage.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Submit 1 decision/ })).toBeTruthy();
  });

  it("warns when two photos of one business are both set as the main photo", () => {
    for (const name of [/Front window/, /Dark corner/]) {
      const c = card(name);
      fireEvent.click(c.getByLabelText("Approve"));
      fireEvent.change(c.getByLabelText("Placement"), { target: { value: "main" } });
    }
    expect(screen.getAllByText(/also set as the main photo/)).toHaveLength(2);
  });
});
