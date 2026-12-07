import { describe, expect, it } from "vitest";
import type { Photo, PhotoType } from "@/lib/directory";
import type { OwnerPhoto } from "@/lib/photos/model";
import { notLiveNote, previewPhotos } from "./preview";

const PUBLIC = "https://example.supabase.co/storage/v1/object/public/business-photos/9";
const publicPhoto = (id: number, photo_type: PhotoType, extra: Partial<Photo> = {}): Photo => ({
  id,
  business_id: 9,
  photo_url: `${PUBLIC}/${id}.jpg`,
  photo_type,
  timeline_slot: null,
  display_order: id,
  approved: true,
  created_at: "2026-12-01T00:00:00Z",
  ...extra,
});
const ownerPhoto = (id: number, placement: OwnerPhoto["placement"], status: OwnerPhoto["status"] = "approved", extra: Partial<OwnerPhoto> = {}): OwnerPhoto => ({
  id,
  status,
  placement,
  timeline_slot: null,
  photo_type: null,
  preview_url: `${PUBLIC}/${id}_thumb.jpg`,
  caption: null,
  created_at: null,
  ...extra,
});

describe("previewPhotos", () => {
  it("is a live listing's public photos, in display order, with their size and blur", () => {
    const photos = previewPhotos(
      [publicPhoto(2, "gallery", { display_order: 2 }), publicPhoto(1, "listing", { display_order: 1, width: 2400, blur_data_url: "data:x" }), publicPhoto(3, "gallery", { approved: false })],
      [ownerPhoto(4, "main")],
      9
    );
    expect(photos.map((p) => p.id)).toEqual([1, 2]);
    expect(photos[0]).toMatchObject({ width: 2400, blur_data_url: "data:x" });
  });

  it("before it's live, is the owner's approved photos in their spots", () => {
    const photos = previewPhotos(
      [],
      [
        ownerPhoto(5, "main"),
        ownerPhoto(6, "portrait"),
        ownerPhoto(7, "timeline", "approved", { timeline_slot: 2 }),
        ownerPhoto(8, "gallery"),
        ownerPhoto(9, "gallery", "pending"),
        ownerPhoto(10, "gallery", "rejected"),
      ],
      42
    );
    expect(photos.map((p) => [p.id, p.photo_type, p.timeline_slot])).toEqual([
      [5, "listing", null],
      [6, "owner", null],
      [7, "timeline", 2],
      [8, "gallery", null],
    ]);
    expect(photos.every((p) => p.business_id === 42 && p.approved)).toBe(true);
  });

  it("uses the full photo, not the 480 px thumbnail, when the API sends it", () => {
    const [photo] = previewPhotos([], [ownerPhoto(3, "main", "approved", { full_url: `${PUBLIC}/3.jpg` })], 9);
    expect(photo.photo_url).toBe(`${PUBLIC}/3.jpg`);
  });

  it("skips photos with nothing to show", () => {
    expect(previewPhotos([], [ownerPhoto(11, "main", "approved", { preview_url: null })], 9)).toEqual([]);
  });
});

describe("notLiveNote", () => {
  it("says why the listing isn't live, without names or promised times", () => {
    expect(notLiveNote({ status: "approved" })).toBeNull();
    expect(notLiveNote({ status: "pending", listing_submitted_at: "2026-12-01T00:00:00Z" })).toMatch(/^Not live yet: in review\./);
    expect(notLiveNote({ status: "pending", listing_submitted_at: null })).toMatch(/^Not live yet: not submitted\./);
    // Sent back with "Needs changes": back in draft, but not "not submitted".
    const sentBack = { note: "Add your hours.", requested_at: "2026-12-06T10:00:00Z" };
    expect(notLiveNote({ status: "pending", listing_submitted_at: null, changes_requested: sentBack })).toBe(
      "Not live yet: changes requested. See the note from our team."
    );
    expect(notLiveNote({ status: "pending", listing_submitted_at: "2026-12-07T00:00:00Z", changes_requested: null })).toMatch(/in review/);
    expect(notLiveNote({ status: "suspended" })).toMatch(/^Paused/);
    expect(notLiveNote({ status: "rejected" })).toMatch(/^Not live/);
    for (const status of ["pending", "suspended", "rejected"] as const) {
      expect(notLiveNote({ status })).not.toMatch(/status|pending|hours|days|Tessa/i);
    }
  });
});
