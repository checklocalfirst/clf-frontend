import { describe, expect, it } from "vitest";
import type { PhotoType } from "@/lib/directory";
import { chooseHero, heroShape } from "./hero";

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

describe("heroShape", () => {
  it("wide only from 1.2 times wider than tall", () => {
    expect(heroShape({ width: 1200, height: 1000 })).toBe("wide");
    expect(heroShape({ width: 1600, height: 900 })).toBe("wide");
    expect(heroShape({ width: 1190, height: 1000 })).toBe("tall");
  });

  it("portraits, squares and photos without a stored size are tall", () => {
    expect(heroShape({ width: 1179, height: 1567 })).toBe("tall");
    expect(heroShape({ width: 1000, height: 1000 })).toBe("tall");
    expect(heroShape({ width: null, height: null })).toBe("tall");
    expect(heroShape({})).toBe("tall");
  });
});
