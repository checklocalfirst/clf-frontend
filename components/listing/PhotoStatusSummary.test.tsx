// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { describePhotoCounts, PHOTO_REVIEW_HELP } from "@/lib/photos/model";
import PhotoStatusSummary from "./PhotoStatusSummary";

let photos: unknown[] = [];
vi.mock("@/lib/useApiResource", () => ({
  useApiResource: () => ({ data: photos, loading: false, error: null, refetch: vi.fn(), setData: vi.fn() }),
}));

afterEach(cleanup);

describe("owner photo statuses", () => {
  it('uses "In review", "Approved" and "Not approved"', () => {
    expect(describePhotoCounts({ pending: 2, approved: 1, rejected: 1 })).toBe("1 approved · 2 in review · 1 not approved");
    expect(describePhotoCounts({ pending: 0, approved: 0, rejected: 0 })).toBe("No photos yet");
  });

  it("explains review and says the details were emailed, without reviewer notes", () => {
    photos = [
      { id: 1, status: "pending" },
      { id: 2, status: "approved" },
      { id: 3, status: "rejected", review_note: "Too dark" },
    ];
    render(<PhotoStatusSummary slug="example-goods" />);
    expect(screen.getByText("In review")).toBeTruthy();
    expect(screen.getByText("Approved")).toBeTruthy();
    expect(screen.getByText("Not approved")).toBeTruthy();
    expect(screen.getByText(PHOTO_REVIEW_HELP)).toBeTruthy();
    expect(screen.getByText("We've emailed you the details.")).toBeTruthy();
    expect(screen.queryByText(/Too dark/)).toBeNull();
    expect(screen.queryByText(/pending|waiting|rejected/i)).toBeNull();
  });

  it("doesn't claim an email for photos taken down without one", () => {
    photos = [
      { id: 1, status: "rejected", review_emailed: false },
      { id: 2, status: "rejected", review_emailed: false },
    ];
    render(<PhotoStatusSummary slug="example-goods" />);
    expect(screen.getByText("They aren't shown on your listing.")).toBeTruthy();
    expect(screen.queryByText(/emailed/)).toBeNull();
    cleanup();

    photos = [
      { id: 1, status: "rejected", review_emailed: false },
      { id: 2, status: "rejected", review_emailed: true },
    ];
    render(<PhotoStatusSummary slug="example-goods" />);
    expect(screen.getByText("They aren't shown on your listing. We've emailed you about the ones declined in review.")).toBeTruthy();
  });

  it("reads the older approved flag", () => {
    photos = [{ id: 1, approved: true }, { id: 2, approved: false }];
    render(<PhotoStatusSummary slug="example-goods" />);
    expect(screen.getByText("Approved")).toBeTruthy();
    expect(screen.getByText("In review")).toBeTruthy();
    expect(screen.queryByText("We've emailed you the details.")).toBeNull();
  });
});
