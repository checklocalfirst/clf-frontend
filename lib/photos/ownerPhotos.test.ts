import { beforeEach, describe, expect, it, vi } from "vitest";
import { countByStatus, describePhotoCounts, milestoneSpot, photoStatusLabel, MAIN_SPOT } from "./model";
import { moveOwnerPhoto, toOwnerPhoto, uploadOwnerPhoto, type OwnerPhotoResponse } from "./ownerPhotos";

const apiFetch = vi.hoisted(() => vi.fn());
vi.mock("../api", async (importOriginal) => ({ ...(await importOriginal<typeof import("../api")>()), apiFetch }));

beforeEach(() => apiFetch.mockReset());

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

  it("reads the milestone of a timeline photo, and ignores one out of range", () => {
    expect(toOwnerPhoto({ id: 5, status: "approved", placement: "timeline", timeline_slot: 2 })).toMatchObject({ placement: "timeline", timeline_slot: 2 });
    expect(toOwnerPhoto({ id: 6, status: "approved", placement: "timeline", timeline_slot: 9 }).timeline_slot).toBeNull();
  });

  it("never carries the reviewer's note to the owner's page (it's emailed instead)", () => {
    const raw = { id: 4, status: "rejected", review_note: "Too dark" } as OwnerPhotoResponse;
    expect(JSON.stringify(toOwnerPhoto(raw))).not.toContain("Too dark");
  });

  it("keeps whether the owner was emailed about a photo not approved", () => {
    expect(toOwnerPhoto({ id: 4, status: "rejected", review_emailed: false }).review_emailed).toBe(false);
    expect(toOwnerPhoto({ id: 5, status: "rejected", review_emailed: true }).review_emailed).toBe(true);
    expect(toOwnerPhoto({ id: 6, status: "rejected" }).review_emailed).toBeNull();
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

describe("spot requests", () => {
  const photoFile = new File([new Uint8Array(4)], "shop.jpg", { type: "image/jpeg" });

  function sentForm(): FormData {
    return apiFetch.mock.calls[0][1].body as FormData;
  }

  it("uploads into a spot: the placement, and the milestone for the timeline", async () => {
    apiFetch.mockResolvedValue({ photo: { id: 9, status: "pending", preview_url: null } });
    const photo = await uploadOwnerPhoto("t", "sierra-bakes", photoFile, { spot: milestoneSpot(3) });
    expect(sentForm().get("placement")).toBe("timeline");
    expect(sentForm().get("timeline_slot")).toBe("3");
    // An answer without the spot still shows the photo where it was sent.
    expect(photo).toMatchObject({ id: 9, placement: "timeline", timeline_slot: 3 });
  });

  it("sends the size and blur preview but not the thumbnail, which the API wouldn't keep", async () => {
    apiFetch.mockResolvedValue({ photo: { id: 9, status: "pending", preview_url: null } });
    const thumbnail = new File([new Uint8Array(2)], "shop_thumb.jpg", { type: "image/jpeg" });
    await uploadOwnerPhoto("t", "sierra-bakes", photoFile, { details: { width: 1200, height: 800, thumbnail, blurDataUrl: "data:image/jpeg;base64,AA" } });
    expect(sentForm().get("width")).toBe("1200");
    expect(sentForm().get("blur_data_url")).toBe("data:image/jpeg;base64,AA");
    expect(sentForm().has("thumbnail")).toBe(false);
  });

  it("leaves the spot out of a plain upload, which goes to the gallery", async () => {
    apiFetch.mockResolvedValue({ photo: { id: 9, status: "pending", preview_url: null } });
    await uploadOwnerPhoto("t", "sierra-bakes", photoFile);
    expect(sentForm().has("placement")).toBe(false);
    expect(sentForm().has("timeline_slot")).toBe(false);
  });

  it("moves an approved photo with PATCH, and says which photo went to the gallery", async () => {
    apiFetch.mockResolvedValue({ photo: { id: 4, status: "approved", placement: "main" }, moved_to_gallery_id: 2 });
    const result = await moveOwnerPhoto("t", "sierra-bakes", 4, MAIN_SPOT);
    expect(apiFetch).toHaveBeenCalledWith("/businesses/sierra-bakes/photos/4", {
      method: "PATCH",
      token: "t",
      body: JSON.stringify({ placement: "main" }),
    });
    expect(result).toMatchObject({ photo: { id: 4, placement: "main" }, movedToGalleryId: 2 });
  });
});
