import { describe, expect, it } from "vitest";
import { isPublicStorageUrl, skipsImageOptimiser, storageImagePattern } from "./storageUrls";

const PROJECT = "https://abcd.supabase.co";
const PUBLIC_PHOTO = `${PROJECT}/storage/v1/object/public/business-photos/9/photo.jpg`;

describe("storageImagePattern", () => {
  it("allows only public Storage objects on the project's own host, with no query", () => {
    expect(storageImagePattern(PROJECT)).toEqual({
      protocol: "https",
      hostname: "abcd.supabase.co",
      port: "",
      pathname: "/storage/v1/object/public/**",
      search: "",
    });
  });

  it("keeps the protocol and port of a local Supabase", () => {
    expect(storageImagePattern("http://localhost:54321")).toMatchObject({ protocol: "http", hostname: "localhost", port: "54321" });
  });

  it.each(["", "  ", "abcd.supabase.co", "ftp://abcd.supabase.co"])("fails the build for %j", (value) => {
    expect(() => storageImagePattern(value)).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });
});

describe("isPublicStorageUrl", () => {
  it("accepts a public photo in this project", () => {
    expect(isPublicStorageUrl(PUBLIC_PHOTO, PROJECT)).toBe(true);
  });

  it.each([
    ["another Supabase project", "https://evil.supabase.co/storage/v1/object/public/x/photo.jpg"],
    ["a look-alike host", "https://abcd.supabase.co.evil.example/storage/v1/object/public/x/photo.jpg"],
    ["a signed URL for a photo in review", `${PROJECT}/storage/v1/object/sign/business-photos-pending/9/p.jpg?token=abc`],
    ["a public URL with a query", `${PUBLIC_PHOTO}?width=4000`],
    ["plain http", PUBLIC_PHOTO.replace("https:", "http:")],
    ["a render endpoint", `${PROJECT}/storage/v1/render/image/public/business-photos/9/photo.jpg`],
    ["a local preview", "blob:http://localhost:3000/1234"],
    ["not a URL", "photo.jpg"],
  ])("refuses %s", (_label, src) => {
    expect(isPublicStorageUrl(src, PROJECT)).toBe(false);
  });

  it("refuses everything when the project URL isn't set", () => {
    expect(isPublicStorageUrl(PUBLIC_PHOTO, undefined)).toBe(false);
  });
});

describe("skipsImageOptimiser", () => {
  it("optimises our public photos and the site's own files", () => {
    expect(skipsImageOptimiser(`https://example.supabase.co/storage/v1/object/public/business-photos/1/a.jpg`)).toBe(false);
    expect(skipsImageOptimiser("/mainpage3.JPG")).toBe(false);
  });

  it("shows any other remote URL as it is, instead of a broken image", () => {
    expect(skipsImageOptimiser("https://old-project.supabase.co/storage/v1/object/public/business-photos/1/a.jpg")).toBe(true);
    expect(skipsImageOptimiser("https://example.supabase.co/storage/v1/object/sign/business-photos-pending/1/a.jpg?token=t")).toBe(true);
  });
});
