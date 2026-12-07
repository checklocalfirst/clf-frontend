import { describe, expect, it } from "vitest";
import type { Photo, PhotoType } from "@/lib/directory";
import type { OwnerPhoto } from "@/lib/photos/model";
import { chooseHero, heroLayout, HERO_HEIGHT, previewHero } from "./hero";

const photo = (id: number, photo_type: PhotoType) => ({ id, photo_type });

describe("chooseHero", () => {
  it("leads with the main photo and keeps the whole gallery below", () => {
    const { hero, gallery } = chooseHero([photo(1, "gallery"), photo(2, "listing"), photo(3, "owner"), photo(4, "gallery")]);
    expect(hero?.id).toBe(2);
    expect(gallery.map((p) => p.id)).toEqual([1, 4]);
  });

  it("without a main photo, leads with the first gallery photo and doesn't repeat it below", () => {
    const { hero, gallery } = chooseHero([photo(3, "owner"), photo(5, "gallery"), photo(6, "gallery"), photo(7, "timeline")]);
    expect(hero?.id).toBe(5);
    expect(gallery.map((p) => p.id)).toEqual([6]);
  });

  it("a listing whose only photo is its main photo still gets a hero (it used to show nothing)", () => {
    expect(chooseHero([photo(9, "listing")])).toEqual({ hero: photo(9, "listing"), gallery: [] });
  });

  it("no hero from an owner portrait or timeline photo, or from nothing", () => {
    expect(chooseHero([photo(3, "owner"), photo(7, "timeline")]).hero).toBeNull();
    expect(chooseHero([])).toEqual({ hero: null, gallery: [] });
  });
});

describe("heroLayout", () => {
  it("a wide, large photo fills the band", () => {
    expect(heroLayout({ width: 2400, height: 1600 })).toEqual({
      fit: "cover",
      sizes: "(min-width: 768px) 100vw, calc(100vw - 32px)",
    });
  });

  it("a portrait is shown whole, sized to the band's height", () => {
    const layout = heroLayout({ width: 1600, height: 2400 });
    expect(layout.fit).toBe("contain");
    // 2:3 at 560px tall is 373px wide on desktop; at 240px, 160px on a phone.
    expect(layout.sizes).toBe("(min-width: 768px) 373px, 160px");
    expect(layout.box).toEqual({ aspectRatio: "1600 / 2400", maxWidth: "min(100%, 1600px)", maxHeight: "2400px" });
  });

  it("a square photo is shown whole", () => {
    expect(heroLayout({ width: 1400, height: 1400 })).toMatchObject({
      fit: "contain",
      sizes: `(min-width: 768px) ${HERO_HEIGHT.desktop}px, ${HERO_HEIGHT.phone}px`,
    });
  });

  it("the switch to filling is at 1.4 : 1", () => {
    expect(heroLayout({ width: 2100, height: 1500 }).fit).toBe("cover"); // exactly 1.4
    expect(heroLayout({ width: 2090, height: 1500 }).fit).toBe("contain");
  });

  it("a wide photo too small to fill a desktop band is shown whole instead of enlarged", () => {
    expect(heroLayout({ width: 1206, height: 800 })).toMatchObject({ fit: "contain", sizes: "(min-width: 768px) 844px, 362px" });
  });

  it("never asks for (or shows) a photo wider than the file itself", () => {
    const small = heroLayout({ width: 500, height: 600 });
    expect(small.sizes).toBe("(min-width: 768px) 467px, 200px");
    const tiny = heroLayout({ width: 300, height: 320 });
    expect(tiny.sizes).toBe("(min-width: 768px) 300px, 225px");
    expect(tiny.box).toMatchObject({ maxWidth: "min(100%, 300px)", maxHeight: "320px" });
  });

  it("an older photo without a stored size is shown whole, and sized as if square (not the band's width)", () => {
    for (const size of [{ width: null, height: null }, {}, { width: 1200, height: null }]) {
      expect(heroLayout(size)).toEqual({ fit: "contain", sizes: "(min-width: 768px) 560px, 240px" });
    }
  });
});

describe("previewHero (the owner's /dashboard/me)", () => {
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

  it("is the public page's full-size hero for a live listing, with its size and blur", () => {
    const hero = previewHero([publicPhoto(1, "gallery"), publicPhoto(2, "listing", { width: 2400, height: 1600, blur_data_url: "data:x" })], []);
    expect(hero).toEqual({ url: `${PUBLIC}/2.jpg`, width: 2400, height: 1600, blur_data_url: "data:x" });
  });

  it("never uses the 480 px thumbnail when the full photo is known", () => {
    const hero = previewHero([], [ownerPhoto(3, "main", "approved", { full_url: `${PUBLIC}/3.jpg` })]);
    expect(hero?.url).toBe(`${PUBLIC}/3.jpg`);
  });

  it("before the listing is live, uses the owner's approved main photo, else the first gallery photo", () => {
    expect(previewHero([], [ownerPhoto(4, "gallery"), ownerPhoto(5, "main")])?.url).toBe(`${PUBLIC}/5_thumb.jpg`);
    expect(previewHero([], [ownerPhoto(6, "portrait"), ownerPhoto(7, "gallery")])?.url).toBe(`${PUBLIC}/7_thumb.jpg`);
  });

  it("is null with nothing approved to lead with", () => {
    expect(previewHero([], [ownerPhoto(8, "main", "pending"), ownerPhoto(9, "portrait")])).toBeNull();
    expect(previewHero([publicPhoto(10, "owner")], [])).toBeNull();
  });
});
