// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { toOwnerPhoto, type OwnerPhotoResponse } from "@/lib/photos/ownerPhotos";
import OwnerPhotoGrid from "./OwnerPhotoGrid";

afterEach(cleanup);

const photos = [
  toOwnerPhoto({ id: 1, status: "pending", preview_url: "https://example.test/signed/1.jpg", caption: "New counter" }),
  toOwnerPhoto({ id: 2, status: "approved", placement: "main", preview_url: "https://example.test/2.jpg" }),
  // The API may still send the note; it must not reach the page.
  toOwnerPhoto({ id: 3, status: "rejected", review_note: "Too dark, try daylight" } as OwnerPhotoResponse),
];

describe("OwnerPhotoGrid", () => {
  it("groups photos by status, with placement for approved ones", () => {
    render(<OwnerPhotoGrid photos={photos} onDelete={vi.fn()} />);

    const inReview = screen.getByRole("region", { name: "In review (1)" });
    expect(within(inReview).getByText("New counter")).toBeTruthy();
    expect(within(inReview).getByText("Every photo is reviewed before it appears on your listing. We'll email you once it's done.")).toBeTruthy();

    const approved = screen.getByRole("region", { name: "Approved (1)" });
    expect(within(approved).getByText("Shown as: Main photo")).toBeTruthy();

    const notApproved = screen.getByRole("region", { name: "Not approved (1)" });
    expect(within(notApproved).getByText("We've emailed you the details.")).toBeTruthy();
    expect(screen.queryByText(/Too dark/)).toBeNull();
  });

  it("offers delete on every photo, including not approved ones", () => {
    const onDelete = vi.fn();
    render(<OwnerPhotoGrid photos={photos} onDelete={onDelete} />);

    const buttons = screen.getAllByRole("button", { name: /^Delete / });
    expect(buttons).toHaveLength(3);
    fireEvent.click(within(screen.getByRole("region", { name: "Not approved (1)" })).getByRole("button"));
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }));
  });

  it("says so when there are no photos yet", () => {
    render(<OwnerPhotoGrid photos={[]} onDelete={vi.fn()} />);
    expect(screen.getByText(/No photos yet/)).toBeTruthy();
  });
});
