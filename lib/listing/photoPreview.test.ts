import { describe, expect, it } from "vitest";
import type { Photo, PhotoType } from "@/lib/directory";
import { GALLERY_SPOT, LOGO_SPOT, MAIN_SPOT, milestoneSpot, PORTRAIT_SPOT, type OwnerPhoto } from "@/lib/photos/model";
import { notShownYet, ownerPhotosForPreview, withDrafts } from "./photoPreview";

const photo = (id: number, photo_type: PhotoType): Photo => ({ id, business_id: 1, photo_url: `p${id}`, photo_type, timeline_slot: null, display_order: id, approved: true, created_at: "" });
const draft = (url: string) => ({ url, width: 800, height: 600 });
const summary = (photos: Photo[]) => photos.map((p) => `${p.photo_type} ${p.photo_url}`);

describe("withDrafts", () => {
  const saved = [photo(1, "logo"), photo(2, "listing"), photo(3, "gallery")];

  it("puts a photo in its place and the old one last in the gallery, as saving does", () => {
    expect(summary(withDrafts(saved, MAIN_SPOT, [draft("new"), draft("extra")], 1))).toEqual(["logo p1", "gallery p3", "gallery p2", "listing new"]);
  });

  it("drops a replaced logo instead of moving it to the gallery", () => {
    expect(summary(withDrafts(saved, LOGO_SPOT, [draft("new")], 1))).toEqual(["listing p2", "gallery p3", "logo new"]);
  });

  it("adds every gallery photo at the end, with ids of their own", () => {
    const photos = withDrafts(saved, GALLERY_SPOT, [draft("a"), draft("b")], 1);
    expect(summary(photos).slice(-2)).toEqual(["gallery a", "gallery b"]);
    expect(new Set(photos.map((p) => p.id)).size).toBe(5);
  });
});

it("ownerPhotosForPreview adds photos in review where they were sent, newest winning", () => {
  const own = (id: number, status: OwnerPhoto["status"], placement: OwnerPhoto["placement"]): OwnerPhoto => ({ id, status, placement, timeline_slot: null, photo_type: null, preview_url: `p${id}`, caption: null, created_at: `2026-12-0${id}` });
  const photos = ownerPhotosForPreview([own(4, "pending", "logo"), own(3, "pending", "logo"), own(1, "approved", "main"), own(2, "rejected", "gallery")], 1);
  expect(summary(photos)).toEqual(["listing p1", "logo p4"]);
});

it("notShownYet says why a photo wouldn't show", () => {
  expect(notShownYet({ about_owner: "Hi" }, PORTRAIT_SPOT)).toBeNull();
  expect(notShownYet({ about_owner: " " }, PORTRAIT_SPOT)).toMatch(/Meet the Owner/);
  expect(notShownYet({ business_tier: "basic" }, milestoneSpot(1))).toMatch(/Premium/);
  expect(notShownYet({ business_tier: "premium", timeline_year_1: 2020 }, milestoneSpot(1))).toMatch(/milestone 1/);
  expect(notShownYet({ business_tier: "premium", timeline_year_1: 2020, timeline_description_1: "Opened" }, milestoneSpot(1))).toBeNull();
  expect(notShownYet({}, MAIN_SPOT)).toBeNull();
});
