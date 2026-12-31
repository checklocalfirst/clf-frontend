import { describe, expect, it } from "vitest";
import {
  allSpots,
  choosePhotoLabel,
  galleryEmptyMessage,
  milestoneSpot,
  notApprovedGroupHelp,
  notApprovedHelp,
  photoTypeOfSpot,
  spotOfPhotoType,
  moveLabel,
  placeLabel,
  replacePhotoLabel,
  placementLabel,
  singleSpotsFor,
  spotAnchor,
  spotFromKey,
  spotKey,
  spotLabel,
  GALLERY_SPOT,
  FEATURE_SPOT,
  LOGO_SPOT,
  MAIN_SPOT,
  PORTRAIT_SPOT,
  type OwnerPhoto,
  type PhotoPlacement,
  type PhotoStatus,
  type TimelineSlot,
} from "./model";
import { applyMove, arrangePhotos, moveTargets, photoNames } from "./spots";

function photo(id: number, status: PhotoStatus, placement: PhotoPlacement | null, slot: TimelineSlot | null = null, minute = id): OwnerPhoto {
  return {
    id,
    status,
    placement,
    timeline_slot: slot,
    photo_type: null,
    preview_url: null,
    caption: null,
    created_at: `2026-12-06T10:${String(minute).padStart(2, "0")}:00Z`,
  };
}

const basic = singleSpotsFor(false);
const premium = singleSpotsFor(true);

describe("spots", () => {
  it("run from the top of the listing down: logo, main photo, feature photo, portrait, plus three milestones on Premium", () => {
    expect(basic.map(spotKey)).toEqual(["logo", "main", "feature", "portrait"]);
    expect(premium.map(spotKey)).toEqual(["logo", "main", "feature", "portrait", "timeline-1", "timeline-2", "timeline-3"]);
  });

  it("round-trip through their keys, and refuse anything else", () => {
    for (const spot of [...premium, GALLERY_SPOT]) expect(spotFromKey(spotKey(spot))).toEqual(spot);
    expect(spotFromKey("timeline-4")).toBeNull();
    expect(spotFromKey("roof")).toBeNull();
    expect(spotAnchor(MAIN_SPOT)).toBe("spot-main");
  });

  it("have owner-facing names and move wording", () => {
    expect(premium.map(spotLabel)).toEqual(["Logo", "Main photo", "Feature photo", "Owner portrait", "Milestone 1 photo", "Milestone 2 photo", "Milestone 3 photo"]);
    expect(moveLabel(MAIN_SPOT)).toBe("Use as main photo");
    expect(moveLabel(milestoneSpot(2))).toBe("Use for milestone 2");
    expect(moveLabel(GALLERY_SPOT)).toBe("Move to gallery");
    expect(moveLabel(FEATURE_SPOT)).toBe("Use as feature photo");
    expect(placementLabel({ placement: "timeline", timeline_slot: 3 })).toBe("Milestone 3 photo");
  });

  it("name their file buttons without saying photo twice", () => {
    expect(premium.map(choosePhotoLabel)).toEqual([
      "Choose your logo",
      "Choose a main photo",
      "Choose a feature photo",
      "Choose an owner portrait",
      "Choose a photo for milestone 1",
      "Choose a photo for milestone 2",
      "Choose a photo for milestone 3",
    ]);
    expect(replacePhotoLabel(milestoneSpot(2))).toBe("Replace the milestone 2 photo");
    expect(replacePhotoLabel(PORTRAIT_SPOT)).toBe("Replace the owner portrait");
    expect([MAIN_SPOT, milestoneSpot(1), GALLERY_SPOT].map(placeLabel)).toEqual(["Main photo", "Milestone 1", "Gallery"]);
  });
});

describe("not approved wording", () => {
  it("claims an email only for photos declined in review", () => {
    expect(notApprovedHelp({ review_emailed: true })).toBe("We've emailed you the details.");
    expect(notApprovedHelp({})).toBe("We've emailed you the details.");
    expect(notApprovedHelp({ review_emailed: false })).toBe("Not shown on your listing.");
    expect(notApprovedGroupHelp([{ review_emailed: true }, {}])).toBe("We've emailed you the details.");
    expect(notApprovedGroupHelp([{ review_emailed: false }])).toBe("They aren't shown on your listing.");
    expect(notApprovedGroupHelp([{ review_emailed: false }, { review_emailed: true }])).toBe(
      "They aren't shown on your listing. We've emailed you about the ones declined in review."
    );
  });
});

describe("galleryEmptyMessage", () => {
  it("points to photos in review instead of saying there are none", () => {
    expect(galleryEmptyMessage(0)).toBe("No gallery photos yet.");
    expect(galleryEmptyMessage(1)).toBe("No gallery photos on your listing yet. 1 photo is in review below.");
    expect(galleryEmptyMessage(4)).toBe("No gallery photos on your listing yet. 4 photos are in review below.");
  });
});

describe("photoNames", () => {
  it("names each photo by caption, else by its spot or its place in its list", () => {
    const captioned = { ...photo(5, "approved", "gallery"), caption: "Patio" };
    const arrangement = arrangePhotos(
      [
        photo(1, "approved", "main"),
        photo(2, "pending", "main"),
        photo(3, "approved", "gallery"),
        photo(4, "approved", "gallery"),
        captioned,
        photo(6, "pending", "gallery"),
        photo(7, "rejected", "gallery"),
        photo(8, "approved", "timeline", 2),
      ],
      premium
    );
    const names = photoNames(arrangement);
    expect(names.get(1)).toBe("Main photo");
    expect(names.get(2)).toBe("Main photo (in review)");
    expect(names.get(8)).toBe("Milestone 2 photo");
    expect(names.get(5)).toBe("Patio");
    expect(new Set(names.values()).size).toBe(8);
    expect(names.get(6)).toBe("Photo 1 in review");
    expect(names.get(7)).toBe("Photo 1 not approved");
    expect([names.get(3), names.get(4)]).toEqual(["Gallery photo 1", "Gallery photo 2"]);
  });
});

describe("spots as stored (photo_type + timeline_slot)", () => {
  it("list every spot for admins, milestones included", () => {
    expect(allSpots().map(spotLabel)).toEqual(["Logo", "Main photo", "Feature photo", "Gallery", "Owner portrait", "Milestone 1 photo", "Milestone 2 photo", "Milestone 3 photo"]);
  });

  it("round-trip through the columns the API stores", () => {
    for (const spot of allSpots()) {
      const { photo_type, timeline_slot } = photoTypeOfSpot(spot);
      expect(spotOfPhotoType(photo_type, timeline_slot)).toEqual(spot);
    }
    expect(photoTypeOfSpot(MAIN_SPOT)).toEqual({ photo_type: "listing", timeline_slot: null });
    expect(photoTypeOfSpot(milestoneSpot(3))).toEqual({ photo_type: "timeline", timeline_slot: 3 });
    // A milestone photo without a milestone has no spot.
    expect(spotOfPhotoType("timeline", null)).toBeNull();
  });
});

describe("arrangePhotos", () => {
  it("shows each photo once: in its spot, as the spot's newest request, in the gallery, or listed", () => {
    const photos = [
      photo(1, "approved", "main"),
      photo(2, "approved", "gallery"),
      photo(3, "pending", "main", null, 30), // newest request for main
      photo(4, "pending", "main", null, 20), // an older one
      photo(5, "rejected", "portrait"), // the empty portrait spot shows why
      photo(6, "pending", "gallery"),
      photo(7, "rejected", "main"), // main is filled: just listed
    ];
    const { spots, gallery, inReview, notApproved } = arrangePhotos(photos, basic);

    expect(spots.map((s) => [spotKey(s.spot), s.photo?.id ?? null, s.request?.id ?? null])).toEqual([
      ["logo", null, null],
      ["main", 1, 3],
      ["feature", null, null],
      ["portrait", null, 5],
    ]);
    expect(gallery.map((p) => p.id)).toEqual([2]);
    expect(inReview.map((p) => p.id)).toEqual([4, 6]);
    expect(notApproved.map((p) => p.id)).toEqual([7]);
  });

  it("prefers a photo in review over a declined one for an empty spot", () => {
    const { spots, notApproved } = arrangePhotos([photo(1, "rejected", "portrait", null, 50), photo(2, "pending", "portrait")], basic);
    expect(spots[3].request?.id).toBe(2);
    expect(notApproved.map((p) => p.id)).toEqual([1]);
  });

  it("puts each milestone's photo in its own spot on Premium, and in the gallery list otherwise", () => {
    const photos = [photo(1, "approved", "timeline", 1), photo(2, "approved", "timeline", 2), photo(3, "pending", "timeline", 3)];
    const onPremium = arrangePhotos(photos, premium);
    expect(onPremium.spots.slice(4).map((s) => [s.photo?.id ?? null, s.request?.id ?? null])).toEqual([
      [1, null],
      [2, null],
      [null, 3],
    ]);
    const onBasic = arrangePhotos(photos, basic);
    expect(onBasic.gallery.map((p) => p.id)).toEqual([1, 2]);
    expect(onBasic.inReview.map((p) => p.id)).toEqual([3]);
  });
});

describe("moving", () => {
  it("offers every other spot for an approved photo, and nothing for one in review or not approved", () => {
    expect(moveTargets(photo(1, "approved", "gallery"), premium).map(spotKey)).toEqual([
      "logo",
      "main",
      "feature",
      "portrait",
      "timeline-1",
      "timeline-2",
      "timeline-3",
    ]);
    expect(moveTargets(photo(1, "approved", "main"), basic).map(spotKey)).toEqual(["logo", "feature", "portrait", "gallery"]);
    expect(moveTargets(photo(1, "pending", "gallery"), basic)).toEqual([]);
    expect(moveTargets(photo(1, "rejected", "gallery"), basic)).toEqual([]);
  });

  it("swaps like the database does: the approved photo in the spot drops to the gallery", () => {
    const before = [photo(1, "approved", "main"), photo(2, "approved", "gallery"), photo(3, "pending", "main")];
    const after = applyMove(before, 2, MAIN_SPOT);
    expect(after.map((p) => [p.id, p.placement])).toEqual([
      [1, "gallery"],
      [2, "main"],
      [3, "main"], // a request isn't in the spot, so it's untouched
    ]);
  });

  it("takes a replaced logo down instead of putting it in the gallery (API 074)", () => {
    const after = applyMove([photo(1, "approved", "logo"), photo(2, "approved", "main")], 2, LOGO_SPOT);
    expect(after.map((p) => [p.id, p.placement, p.status])).toEqual([
      [1, "logo", "rejected"],
      [2, "logo", "approved"],
    ]);
    expect(notApprovedHelp(after[0])).toBe("Not shown on your listing.");
  });

  it("moves between milestones, and to the gallery without touching anything else", () => {
    const before = [photo(1, "approved", "timeline", 1), photo(2, "approved", "timeline", 2), photo(3, "approved", "portrait")];
    expect(applyMove(before, 1, milestoneSpot(2)).map((p) => [p.id, p.placement, p.timeline_slot])).toEqual([
      [1, "timeline", 2],
      [2, "gallery", null],
      [3, "portrait", null],
    ]);
    expect(applyMove(before, 1, GALLERY_SPOT).map((p) => [p.id, p.placement, p.timeline_slot])).toEqual([
      [1, "gallery", null],
      [2, "timeline", 2],
      [3, "portrait", null],
    ]);
    expect(applyMove(before, 2, PORTRAIT_SPOT).map((p) => [p.id, p.placement])).toEqual([
      [1, "timeline"],
      [2, "portrait"],
      [3, "gallery"],
    ]);
  });
});
