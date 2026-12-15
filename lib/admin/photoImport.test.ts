import { describe, expect, it } from "vitest";
import { base64ToBytes, chooseRole, fileNameFor, pageNames, planImport, type FoundPhoto, type ImportRole } from "./photoImport";

const found: FoundPhoto[] = ["a", "b", "c", "d"].map((name) => ({ url: `https://x.com/${name}.jpg`, source: "page", alt: null }));
const url = (name: string) => `https://x.com/${name}.jpg`;

describe("planImport", () => {
  it("uploads the main photo, then the owner photo, then the gallery in page order after existing photos", () => {
    const chosen = new Map<string, ImportRole>([
      [url("d"), "gallery"],
      [url("c"), "owner"],
      [url("a"), "gallery"],
      [url("b"), "main"],
    ]);
    expect(planImport(found, chosen, 5)).toEqual([
      { url: url("b"), photo_type: "listing" },
      { url: url("c"), photo_type: "owner" },
      { url: url("a"), photo_type: "gallery", display_order: 5 },
      { url: url("d"), photo_type: "gallery", display_order: 6 },
    ]);
  });

  it("skips photos that weren't ticked", () => {
    expect(planImport(found, new Map(), 0)).toEqual([]);
  });
});

describe("chooseRole", () => {
  it("keeps one main photo: the previous one becomes a gallery photo", () => {
    let chosen = chooseRole(new Map(), url("a"), "main");
    chosen = chooseRole(chosen, url("b"), "main");
    expect([...chosen]).toEqual([
      [url("a"), "gallery"],
      [url("b"), "main"],
    ]);
  });

  it("unticks with null", () => {
    expect(chooseRole(new Map([[url("a"), "owner"]]), url("a"), null).size).toBe(0);
  });
});

describe("fileNameFor", () => {
  it("keeps the photo's own name, cleaned, with the real type's extension", () => {
    expect(fileNameFor("https://x.com/media/Shop%20Front.JPG?v=2", "image/webp")).toBe("Shop-Front.webp");
    expect(fileNameFor("https://x.com/", "image/png")).toBe("website-photo.png");
  });
});

describe("base64ToBytes", () => {
  it("decodes", () => {
    expect([...base64ToBytes("AAEC/w==")]).toEqual([0, 1, 2, 255]);
  });
});

describe("pageNames", () => {
  it("names each page read by the end of its address", () => {
    expect(pageNames(["https://nest.example.com/", "https://nest.example.com/shop", "https://nest.example.com/about-us/"])).toEqual([
      "home page",
      "shop",
      "about us",
    ]);
  });
});
