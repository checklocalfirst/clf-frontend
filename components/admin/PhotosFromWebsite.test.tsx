// @vitest-environment jsdom
// "Add photos from a website" on an admin's business Photos tab.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import type { Photo } from "@/lib/directory";
import PhotosFromWebsite from "./PhotosFromWebsite";

const api = vi.hoisted(() => ({
  scanForPhotos: vi.fn(),
  fetchPhotoFile: vi.fn(),
  uploadPhoto: vi.fn(),
}));

vi.mock("@/lib/admin/photoImport", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/photoImport")>()),
  scanForPhotos: api.scanForPhotos,
  fetchPhotoFile: api.fetchPhotoFile,
}));
vi.mock("@/lib/admin/photos", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/photos")>()),
  uploadPhoto: api.uploadPhoto,
}));
vi.mock("@/lib/compressImage", async (importOriginal) => ({ ...(await importOriginal<object>()), describePhoto: vi.fn().mockResolvedValue(null) }));

const SHOP = "https://jade.example.com/shop.jpg";
const TEA = "https://jade.example.com/tea.jpg";
const ICON = "https://jade.example.com/icon.png";

let onAdded: ReturnType<typeof vi.fn<(photo: Photo) => void>>;
let onDone: ReturnType<typeof vi.fn<(result: { added: number; failed: number }) => void>>;

async function renderIt(existing: { photo_type: "listing" | "owner" | "gallery" }[] = []) {
  await act(async () => {
    render(<PhotosFromWebsite token="admin-token" businessId={59} existingPhotos={existing} onAdded={onAdded} onDone={onDone} />);
  });
}

async function scan(url = "jade.example.com") {
  fireEvent.change(screen.getByLabelText("Website or photo link"), { target: { value: url } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Find photos" }));
  });
}

beforeEach(() => {
  onAdded = vi.fn<(photo: Photo) => void>();
  onDone = vi.fn<(result: { added: number; failed: number }) => void>();
  api.scanForPhotos.mockResolvedValue({
    page_url: "https://jade.example.com/",
    title: "The Jade Lotus",
    images: [
      { url: SHOP, source: "share", alt: "Shop front" },
      { url: TEA, source: "page", alt: null },
      { url: ICON, source: "page", alt: null },
    ],
  });
  api.fetchPhotoFile.mockImplementation(async (_token: string, _id: number, url: string) => new File(["x"], url.split("/").pop()!, { type: "image/jpeg" }));
  api.uploadPhoto.mockImplementation(async (_t: string, _id: number, file: File, photo_type: string) => ({ id: Math.random(), photo_type, photo_url: file.name }));
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PhotosFromWebsite", () => {
  it("scans the pasted link and hides icon-sized images once they load", async () => {
    await renderIt();
    await scan(" jade.example.com ");
    expect(api.scanForPhotos).toHaveBeenCalledWith("admin-token", 59, "jade.example.com");
    const icon = document.querySelector(`img[src="${ICON}"]`)!;
    Object.defineProperty(icon, "naturalWidth", { value: 32 });
    Object.defineProperty(icon, "naturalHeight", { value: 32 });
    fireEvent.load(icon);
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    expect(screen.getByText(/2 photos found on “The Jade Lotus”/)).toBeTruthy();
  });

  it("keeps banners, splash screens and small images behind a button", async () => {
    await renderIt();
    await scan();
    const tea = document.querySelector(`img[src="${TEA}"]`)!;
    Object.defineProperty(tea, "naturalWidth", { value: 2048 });
    Object.defineProperty(tea, "naturalHeight", { value: 4435 });
    fireEvent.load(tea);
    expect(screen.getAllByRole("checkbox")).toHaveLength(2); // shop + icon (size not known yet)
    fireEvent.click(screen.getByRole("button", { name: /Show 1 more image/ }));
    expect(screen.getAllByRole("checkbox")).toHaveLength(3);
  });

  it("adds the ticked photos: the main photo first, then the gallery, through the normal upload", async () => {
    await renderIt([{ photo_type: "gallery" }]);
    await scan();
    const [shop, tea] = screen.getAllByRole("checkbox");
    fireEvent.click(tea);
    fireEvent.click(shop);
    fireEvent.change(screen.getAllByLabelText("Use as")[0], { target: { value: "main" } });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add 2 photos" }));
    });

    expect(api.fetchPhotoFile.mock.calls.map((call) => call[2])).toEqual([SHOP, TEA]);
    expect(api.uploadPhoto.mock.calls.map((call) => [call[3], call[4]])).toEqual([
      ["listing", undefined],
      ["gallery", 1], // after the one gallery photo already there
    ]);
    expect(onAdded).toHaveBeenCalledTimes(2);
    expect(onDone).toHaveBeenCalledWith({ added: 2, failed: 0 });
    // Added photos leave the list.
    expect(screen.queryAllByRole("checkbox")).toHaveLength(1);
  });

  it("warns before replacing the main photo", async () => {
    await renderIt([{ photo_type: "listing" }]);
    await scan();
    fireEvent.click(screen.getAllByRole("checkbox")[0]);
    expect(screen.queryByText(/already has a main photo/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Use as"), { target: { value: "main" } });
    expect(screen.getByText(/already has a main photo/)).toBeTruthy();
  });

  it("says which photos failed and why, and keeps them ticked to try again", async () => {
    api.fetchPhotoFile.mockRejectedValueOnce(new ApiError(400, "That file isn't a JPEG, PNG, WebP or GIF photo, so it can't be added. Pick another photo."));
    await renderIt();
    await scan();
    fireEvent.click(screen.getAllByRole("checkbox")[0]);
    fireEvent.click(screen.getAllByRole("checkbox")[1]);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add 2 photos" }));
    });
    expect(screen.getByRole("alert").textContent).toContain("1 photo wasn't added");
    expect(screen.getByRole("alert").textContent).toContain("isn't a JPEG, PNG, WebP or GIF photo");
    expect(onDone).toHaveBeenCalledWith({ added: 1, failed: 1 });
    expect(screen.getByRole("button", { name: "Add 1 photo" })).toBeTruthy();
  });

  it("shows the API's reason when the page can't be read", async () => {
    api.scanForPhotos.mockRejectedValueOnce(new ApiError(400, "Instagram and Facebook don't let other websites read their pages."));
    await renderIt();
    await scan("instagram.com/jade");
    expect(screen.getByText(/Instagram and Facebook don't let other websites/)).toBeTruthy();
  });

  it("a link to one photo is ticked as the main photo when there is none", async () => {
    api.scanForPhotos.mockResolvedValueOnce({ page_url: SHOP, title: null, images: [{ url: SHOP, source: "link", alt: null }] });
    await renderIt();
    await scan(SHOP);
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Use as") as HTMLSelectElement).value).toBe("main");
  });
});
