// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import type { AuthUser } from "@/lib/auth";
import { IMAGE_MESSAGES, ImageCheckError, type PreparedPhoto } from "@/lib/compressImage";
import { OWN_PHOTOS_LIVE_HELP, PHOTO_REVIEW_HELP, type OwnerPhoto, type PhotoPlacement, type PhotoStatus, type TimelineSlot } from "@/lib/photos/model";
import { PHOTO_DRAG_TYPE } from "@/lib/photos/usePhotoDrop";
import OwnerPhotosManager from "./OwnerPhotosManager";

const mocks = vi.hoisted(() => ({
  listOwnerPhotos: vi.fn(),
  uploadOwnerPhoto: vi.fn(),
  deleteOwnerPhoto: vi.fn(),
  moveOwnerPhoto: vi.fn(),
  reorderOwnerPhotos: vi.fn(),
  setOwnerPhotoFocus: vi.fn(),
  preparePhotoForUpload: vi.fn(),
  user: { user_id: "owner-1", email: "owner@example.com", accountType: "business", access_token: "owner-token" } as AuthUser,
}));

vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useToken: () => "owner-token",
  useAuth: () => ({ user: mocks.user }),
}));
vi.mock("@/lib/photos/ownerPhotos", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/photos/ownerPhotos")>()),
  listOwnerPhotos: mocks.listOwnerPhotos,
  uploadOwnerPhoto: mocks.uploadOwnerPhoto,
  deleteOwnerPhoto: mocks.deleteOwnerPhoto,
  moveOwnerPhoto: mocks.moveOwnerPhoto,
  reorderOwnerPhotos: mocks.reorderOwnerPhotos,
  setOwnerPhotoFocus: mocks.setOwnerPhotoFocus,
}));
vi.mock("@/lib/compressImage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/compressImage")>()),
  preparePhotoForUpload: mocks.preparePhotoForUpload,
}));

const listing = vi.hoisted(() => ({ business: {} as Record<string, unknown> }));
vi.mock("@/components/dashboard/BusinessContext", () => ({ useBusiness: () => ({ business: listing.business }) }));
vi.mock("@/lib/business-dashboard", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/business-dashboard")>()),
  getMyDiscounts: vi.fn().mockResolvedValue([]),
  getMyServices: vi.fn().mockResolvedValue([]),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
// The frame draws into an <iframe>, which jsdom doesn't lay out: here the listing is on the page itself.
vi.mock("@/components/listing/ListingFrame", () => ({ default: ({ children, jumpTo }: { children: ReactNode; jumpTo: string | null }) => <div data-jump={jumpTo}>{children}</div> }));

function file(name: string): File {
  return new File([new Uint8Array(10)], name, { type: "image/jpeg" });
}

function prepared(f: File, extra: Partial<PreparedPhoto> = {}): PreparedPhoto {
  const details = { width: 2000, height: 1500, thumbnail: null, blurDataUrl: "data:image/jpeg;base64,AAAA" };
  return { file: f, width: 2000, height: 1500, warning: null, converted: false, resized: false, details, ...extra };
}

function ownerPhoto(
  id: number,
  status: PhotoStatus,
  placement: PhotoPlacement | null,
  caption: string | null = null,
  slot: TimelineSlot | null = null
): OwnerPhoto {
  return {
    id,
    status,
    placement,
    timeline_slot: slot,
    photo_type: null,
    preview_url: `https://example.test/signed/${id}.jpg`,
    caption,
    created_at: `2026-12-06T10:${String(id).padStart(2, "0")}:00Z`,
  };
}

function pendingPhoto(id: number, caption: string | null = null): OwnerPhoto {
  return ownerPhoto(id, "pending", null, caption);
}

async function renderPage({ premium = false }: { premium?: boolean } = {}) {
  listing.business = {
    id: 1,
    slug: "sierra-bakes",
    name: "Sierra Bakes",
    business_tier: premium ? "premium" : "basic",
    ...Object.fromEntries([1, 2, 3].flatMap((n) => [[`timeline_year_${n}`, 2010 + n], [`timeline_description_${n}`, `Step ${n}`]])),
  };
  render(
    <ToastProvider>
      <OwnerPhotosManager slug="sierra-bakes" premium={premium} />
    </ToastProvider>
  );
  await act(async () => {}); // let the photo list load
}

async function pick(...files: File[]) {
  await act(async () => {
    fireEvent.change(screen.getByLabelText("Choose photos"), { target: { files } });
  });
}

/** A place on the listing. */
const place = (name: string) => within(screen.getByRole("group", { name }));
/** Opens a photo's "Adjust, move or delete". */
const change = (name: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp(`delete: ${name}$`) }));
const moveTo = (name: string, to: string) =>
  act(async () => {
    fireEvent.change(screen.getByLabelText(`Move ${name} to`), { target: { value: to } });
  });

beforeEach(() => {
  mocks.user = { user_id: "owner-1", email: "owner@example.com", accountType: "business", access_token: "owner-token" };
  mocks.listOwnerPhotos.mockResolvedValue([]);
  mocks.preparePhotoForUpload.mockImplementation(async (f: File) => prepared(f));
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:preview");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});

afterEach(cleanup);

describe("adding photos on the listing", () => {
  it("asks for each photo right where it goes, with the milestones only on Premium", async () => {
    await renderPage();
    expect(place("Logo").getByText(/Drag logo here/).textContent).toBe("Drag logo here, or browse");
    expect(place("Main photo").getByText(/Drag your main photo here/)).toBeTruthy();
    expect(place("Owner portrait").getByText(/Drag a photo of the owner here/)).toBeTruthy();
    expect(place("Gallery").getByText("At least 5. 10 or more is ideal, and even more is best!")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Milestone 1 photo" })).toBeNull();
    cleanup();

    await renderPage({ premium: true });
    for (const n of [1, 2, 3]) expect(screen.getByRole("group", { name: `Milestone ${n} photo` })).toBeTruthy();
  });

  it("shows examples in the places still empty, and one fewer for each gallery photo added", async () => {
    mocks.listOwnerPhotos.mockResolvedValue([ownerPhoto(1, "approved", "main", "Storefront"), ownerPhoto(2, "approved", "gallery", "Patio")]);
    await renderPage();
    expect(place("Owner portrait").getByText("Example")).toBeTruthy();
    expect(place("Main photo").queryByText("Example")).toBeNull();
    expect(place("Logo").queryByText("Example")).toBeNull();
    expect(place("Gallery").getAllByText("Example")).toHaveLength(4);
  });

  it("sends a photo as soon as it's picked, then shows it there as in review", async () => {
    mocks.uploadOwnerPhoto.mockImplementation(async (_t: string, _s: string, _f: File, opts: { spot?: { placement: PhotoPlacement } }) =>
      ownerPhoto(30, "pending", opts.spot?.placement ?? null)
    );
    await renderPage();
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Choose your logo"), { target: { files: [file("logo.jpg")] } });
    });
    expect(mocks.uploadOwnerPhoto).toHaveBeenCalledTimes(1);
    // The place, and the size and blur preview, go with the file.
    expect(mocks.uploadOwnerPhoto.mock.calls[0][3]).toMatchObject({ spot: { placement: "logo" }, details: { width: 2000, height: 1500 } });
    expect(place("Logo").getByText("In review")).toBeTruthy();
    expect(place("Logo").queryByText(/Drag logo here/)).toBeNull();
  });

  it("replaces a photo still in review with a new one, instead of keeping both waiting", async () => {
    mocks.listOwnerPhotos.mockResolvedValue([ownerPhoto(3, "pending", "logo")]);
    mocks.uploadOwnerPhoto.mockResolvedValue(ownerPhoto(4, "pending", "logo"));
    mocks.deleteOwnerPhoto.mockResolvedValue(undefined);
    await renderPage();
    await act(async () => {
      fireEvent.change(place("Logo").getByLabelText(/Replace/), { target: { files: [file("logo2.jpg")] } });
    });
    expect(mocks.uploadOwnerPhoto).toHaveBeenCalledTimes(1);
    expect(mocks.deleteOwnerPhoto).toHaveBeenCalledWith("owner-token", "sierra-bakes", 3);
  });

  it("shows each file's own upload error, and still sends the others", async () => {
    mocks.uploadOwnerPhoto.mockImplementation(async (_token: string, _slug: string, f: File) => {
      if (f.name === "odd.jpg") throw new ApiError(400, "That file isn't a photo we can use.");
      return pendingPhoto(41);
    });
    await renderPage();
    await pick(file("patio.jpg"), file("odd.jpg"));

    expect(mocks.uploadOwnerPhoto).toHaveBeenCalledTimes(2);
    // A gallery photo names no spot.
    expect(mocks.uploadOwnerPhoto.mock.calls[0][3].spot).toBeUndefined();
    const gallery = place("Gallery");
    expect(gallery.getByText("In review")).toBeTruthy();
    expect(gallery.getByText("That file isn't a photo we can use.")).toBeTruthy();
    expect(gallery.getByRole("button", { name: "Try again odd.jpg" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("1 photo sent.");
    expect(screen.getByRole("status").textContent).toContain("1 photo couldn't be uploaded.");
  });

  it("explains an iPhone photo it can't read, and asks before sending a small one", async () => {
    mocks.preparePhotoForUpload.mockImplementation(async (f: File) => {
      if (f.name.endsWith(".heic")) throw new ImageCheckError(IMAGE_MESSAGES.heic);
      return prepared(f, { warning: IMAGE_MESSAGES.small(900, 700) });
    });
    mocks.uploadOwnerPhoto.mockResolvedValue(pendingPhoto(41));
    await renderPage();
    await pick(file("IMG_1.heic"), file("shop.jpg"));

    expect(screen.getByText(IMAGE_MESSAGES.heic)).toBeTruthy();
    expect(screen.getByText("This one is small, so it may look blurry.")).toBeTruthy();
    expect(mocks.uploadOwnerPhoto).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Use it anyway shop.jpg" }));
    });
    expect(mocks.uploadOwnerPhoto).toHaveBeenCalledTimes(1);
  });

  it("won't send more than the in-review limit allows, and says so", async () => {
    mocks.listOwnerPhotos.mockResolvedValue(Array.from({ length: 19 }, (_, i) => pendingPhoto(i + 1)));
    mocks.uploadOwnerPhoto.mockResolvedValue(pendingPhoto(41));
    await renderPage();
    await pick(file("fits.jpg"), file("one-more.jpg"));
    expect(mocks.uploadOwnerPhoto).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Up to 20 photos can be in review at a time, so 1 photo wasn't added/)).toBeTruthy();
  });

  it("shows each photo once: in its place, and those not approved in a list below", async () => {
    mocks.listOwnerPhotos.mockResolvedValue([
      ownerPhoto(1, "approved", "main", "Storefront"),
      ownerPhoto(2, "approved", "gallery", "Patio"),
      ownerPhoto(4, "rejected", "portrait", "Me"),
      ownerPhoto(5, "pending", "gallery", "Counter"),
      // The API may still send the note; it must not reach the page.
      { ...ownerPhoto(6, "rejected", "gallery", "Corner"), review_note: "Too dark, try daylight" } as OwnerPhoto,
    ]);
    await renderPage();
    expect(place("Main photo").getByRole("img", { name: "Storefront" })).toBeTruthy();
    expect(place("Gallery").getByRole("img", { name: "Patio" })).toBeTruthy();
    expect(place("Gallery").getByRole("img", { name: "Counter" })).toBeTruthy();
    expect(place("Owner portrait").getByText("Your last photo wasn't approved. We've emailed you the details.")).toBeTruthy();
    expect(screen.getByText(/on your listing$/, { selector: "summary" })).toBeTruthy();
    expect(screen.getAllByText("Corner")).toHaveLength(1);
    expect(screen.queryByText(/Too dark/)).toBeNull();
  });

  it("only says the owner was emailed about photos declined in review", async () => {
    mocks.listOwnerPhotos.mockResolvedValue([
      { ...ownerPhoto(1, "rejected", "gallery", "Declined"), review_emailed: true },
      { ...ownerPhoto(2, "rejected", "gallery", "Hidden long ago"), review_emailed: false },
    ]);
    await renderPage();
    const card = (caption: string) => within(screen.getByText(caption).closest("li")!);
    expect(card("Declined").getByText("We've emailed you the details.")).toBeTruthy();
    expect(card("Hidden long ago").getByText("Not shown on your listing.")).toBeTruthy();
    expect(card("Hidden long ago").queryByText(/emailed/)).toBeNull();
  });

  it("lets an admin who owns the business add a photo straight onto the listing", async () => {
    mocks.user = { ...mocks.user, accountType: "admin", ownsBusiness: true };
    mocks.uploadOwnerPhoto.mockResolvedValue(ownerPhoto(31, "approved", "main", "Counter"));
    await renderPage();
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Choose a main photo"), { target: { files: [file("counter.jpg")] } });
    });
    expect(screen.getByRole("status").textContent).toBe("1 photo added to your listing.");
    expect(place("Main photo").getByRole("img", { name: "Counter" })).toBeTruthy();
    expect(place("Main photo").queryByText("In review")).toBeNull();
  });

  it("tells an admin who owns the business that their photos go live straight away, not that they're reviewed", async () => {
    mocks.user = { ...mocks.user, accountType: "admin", ownsBusiness: true };
    await renderPage();
    expect(screen.getByText(OWN_PHOTOS_LIVE_HELP, { exact: false })).toBeTruthy();
    expect(screen.queryByText(PHOTO_REVIEW_HELP)).toBeNull();
    expect(screen.queryByText(/reviewed|email you/)).toBeNull();
    cleanup();

    mocks.user = { ...mocks.user, accountType: "business", ownsBusiness: undefined };
    await renderPage();
    expect(screen.getByText(PHOTO_REVIEW_HELP, { exact: false })).toBeTruthy();
  });

  it("goes straight to a place linked from elsewhere (#spot-main)", async () => {
    window.location.hash = "#spot-main";
    try {
      await renderPage();
      expect(document.querySelector("[data-jump]")?.getAttribute("data-jump")).toBe('[data-spot="main"]');
    } finally {
      window.location.hash = "";
    }
  });
});

describe("moving approved photos", () => {
  const photos = [ownerPhoto(1, "approved", "main", "Storefront"), ownerPhoto(2, "approved", "gallery", "Patio")];

  beforeEach(() => {
    mocks.listOwnerPhotos.mockResolvedValue(photos);
    mocks.moveOwnerPhoto.mockResolvedValue({ photo: { ...photos[1], placement: "main" }, movedToGalleryId: 1 });
  });

  it("moves a gallery photo to main with Move to; the old main photo drops to the gallery", async () => {
    await renderPage();
    change("Patio");
    await moveTo("Patio", "main");
    expect(mocks.moveOwnerPhoto).toHaveBeenCalledWith("owner-token", "sierra-bakes", 2, { placement: "main" });
    expect(place("Main photo").getByRole("img", { name: "Patio" })).toBeTruthy();
    expect(place("Gallery").getByRole("img", { name: "Storefront" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Now your main photo. The photo that was there is now in the gallery.");
  });

  it("offers the milestones only on Premium", async () => {
    await renderPage();
    change("Patio");
    expect(within(screen.getByLabelText("Move Patio to")).queryByRole("option", { name: /milestone/i })).toBeNull();
    cleanup();

    await renderPage({ premium: true });
    change("Patio");
    expect(within(screen.getByLabelText("Move Patio to")).getAllByRole("option", { name: /milestone/i })).toHaveLength(3);
  });

  it("closes what Change opened with Escape", async () => {
    await renderPage();
    change("Patio");
    fireEvent.keyDown(screen.getByRole("button", { name: "Delete Patio" }), { key: "Escape" });
    expect(screen.queryByRole("button", { name: "Delete Patio" })).toBeNull();
    expect(screen.getByRole("button", { name: "Adjust, move or delete: Patio" })).toBeTruthy();
  });

  it("moves a photo dragged onto another place", async () => {
    await renderPage();
    const dataTransfer = { types: [PHOTO_DRAG_TYPE], getData: () => "2", files: [] };
    await act(async () => {
      fireEvent.drop(screen.getByRole("group", { name: "Main photo" }), { dataTransfer });
    });
    expect(mocks.moveOwnerPhoto).toHaveBeenCalledWith("owner-token", "sierra-bakes", 2, { placement: "main" });
  });

  it("can't move a photo in review, and says why if the API refuses", async () => {
    mocks.listOwnerPhotos.mockResolvedValue([...photos, ownerPhoto(3, "pending", "gallery", "Counter")]);
    mocks.moveOwnerPhoto.mockRejectedValue(new ApiError(409, "Your photos changed while this one was moving. Reload the page and try again."));
    await renderPage();
    expect(screen.getByRole("button", { name: "Delete Counter" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /: Counter$/ })).toBeNull();
    change("Patio");
    await moveTo("Patio", "main");
    expect(screen.getByRole("status").textContent).toBe("Your photos changed while this one was moving. Reload the page and try again.");
    expect(place("Main photo").getByRole("img", { name: "Storefront" })).toBeTruthy();
  });

  describe("gallery order and framing", () => {
    const gallery = [ownerPhoto(11, "approved", "gallery", "Shelf"), ownerPhoto(12, "approved", "gallery", "Window"), ownerPhoto(13, "approved", "gallery", "Counter")];
    const order = () =>
      [...screen.getByRole("list", { name: "Gallery, in listing order" }).querySelectorAll("[data-photo-id]")].map((el) => Number(el.getAttribute("data-photo-id")));

    beforeEach(() => {
      mocks.listOwnerPhotos.mockResolvedValue([ownerPhoto(1, "approved", "main", "Storefront"), ...gallery]);
      mocks.reorderOwnerPhotos.mockImplementation(async (_t: string, _s: string, ids: number[]) => [
        ownerPhoto(1, "approved", "main", "Storefront"),
        ...ids.map((id) => gallery.find((p) => p.id === id) ?? ownerPhoto(id, "approved", "gallery")),
      ]);
    });

    it("shows the gallery in order and reorders it by dragging, saving the whole order", async () => {
      await renderPage();
      expect(order()).toEqual([11, 12, 13]);
      const target = screen.getByRole("list", { name: "Gallery, in listing order" }).querySelector('[data-photo-id="11"]')!;
      const dataTransfer = { types: [PHOTO_DRAG_TYPE], getData: () => "13", files: [] };
      await act(async () => {
        fireEvent.dragOver(target, { dataTransfer });
        fireEvent.drop(target, { dataTransfer });
      });
      expect(mocks.reorderOwnerPhotos).toHaveBeenCalledWith("owner-token", "sierra-bakes", [13, 11, 12]);
      expect(order()).toEqual([13, 11, 12]);
      expect(screen.getByRole("status").textContent).toBe("Gallery order saved.");
    });

    it("moves a photo with Earlier and Later, for keyboards and phones", async () => {
      await renderPage();
      change("Window");
      change("Counter");
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Move Window earlier" }));
      });
      expect(mocks.reorderOwnerPhotos).toHaveBeenCalledWith("owner-token", "sierra-bakes", [12, 11, 13]);
      expect((screen.getByRole("button", { name: "Move Counter later" }) as HTMLButtonElement).disabled).toBe(true);
    });

    it("saves where an approved photo's frame centers it", async () => {
      mocks.setOwnerPhotoFocus.mockResolvedValue(ownerPhoto(1, "approved", "main", "Storefront"));
      await renderPage();
      change("Storefront");
      fireEvent.click(screen.getByRole("button", { name: "Adjust Storefront" }));
      const dialog = screen.getByRole("dialog", { name: "Adjust Storefront" });
      // A main photo of unknown shape counts as tall: beside the buttons on a computer
      // first, the others as previews.
      expect(within(dialog).getByRole("img", { name: /Storefront, shown beside the buttons, on a computer/ })).toBeTruthy();
      expect(within(dialog).getByText("At the top, on a phone")).toBeTruthy();
      fireEvent.keyDown(within(dialog).getByRole("img", { name: /Storefront/ }), { key: "ArrowUp", shiftKey: true });
      await act(async () => {
        fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
      });
      expect(mocks.setOwnerPhotoFocus).toHaveBeenCalledWith("owner-token", "sierra-bakes", 1, { focal_x: 50, focal_y: 60, focal_zoom: null });
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
