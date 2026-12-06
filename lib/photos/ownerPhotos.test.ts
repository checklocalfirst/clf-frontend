import { describe, expect, it } from "vitest";
import { countByStatus, describePhotoCounts, photoStatusLabel } from "./model";
import { toOwnerPhoto, type OwnerPhotoResponse } from "./ownerPhotos";

describe("toOwnerPhoto", () => {
  it("reads the review-queue shape", () => {
    expect(
      toOwnerPhoto({ id: 1, status: "approved", placement: "portrait", preview_url: "https://x/1.jpg", caption: "Me" })
    ).toMatchObject({ id: 1, status: "approved", placement: "portrait", preview_url: "https://x/1.jpg", caption: "Me" });
  });

  it("reads the older shape (approved + photo_type) so the page works before the API update", () => {
    expect(toOwnerPhoto({ id: 2, approved: true, photo_type: "listing", photo_url: "https://x/2.jpg" })).toMatchObject({
      status: "approved",
      placement: "main",
      preview_url: "https://x/2.jpg",
    });
    expect(toOwnerPhoto({ id: 3, approved: false, photo_type: "gallery" }).status).toBe("pending");
  });

  it("never carries the reviewer's note to the owner's page (it's emailed instead)", () => {
    const raw = { id: 4, status: "rejected", review_note: "Too dark" } as OwnerPhotoResponse;
    expect(JSON.stringify(toOwnerPhoto(raw))).not.toContain("Too dark");
  });
});

describe("status words", () => {
  it("calls a pending photo 'In review'", () => {
    expect(photoStatusLabel("pending")).toBe("In review");
  });

  it("summarises counts for the dashboard", () => {
    const counts = countByStatus([{ status: "approved" }, { status: "approved" }, { status: "pending" }]);
    expect(describePhotoCounts(counts)).toBe("2 approved · 1 in review");
    expect(describePhotoCounts(countByStatus([]))).toBe("No photos yet");
  });
});
