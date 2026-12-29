// @vitest-environment jsdom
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

// The live preview draws the whole listing; it has its own tests.
vi.mock("./OwnerDraftPreview", () => ({ default: ({ spot, drafts }: { spot: { placement: string }; drafts: unknown[] }) => <p>{`Preview of ${drafts.length} in ${spot.placement}`}</p> }));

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

/** A photo spot, found by its heading. */
function spot(name: string) {
  return within(screen.getByRole("region", { name }));
}

beforeEach(() => {
  mocks.user = { user_id: "owner-1", email: "owner@example.com", accountType: "business", access_token: "owner-token" };
  mocks.listOwnerPhotos.mockResolvedValue([]);
  mocks.preparePhotoForUpload.mockImplementation(async (f: File) => prepared(f));
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:preview");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});

afterEach(cleanup);

describe("OwnerPhotosManager", () => {
  it("shows each file's own upload error, and still sends the others", async () => {
    mocks.uploadOwnerPhoto.mockImplementation(async (_token: string, _slug: string, f: File, opts: { caption?: string }) => {
      if (f.name === "blurry.jpg") throw new ApiError(400, "That file isn't a photo we can use.");
      return pendingPhoto(41, opts.caption ?? null);
    });
    await renderPage();
    await pick(file("patio.jpg"), file("blurry.jpg"));

    fireEvent.change(screen.getAllByLabelText("Caption (optional)")[0], { target: { value: "Our patio" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send 2 photos for review" }));
    });

    expect(mocks.uploadOwnerPhoto).toHaveBeenCalledTimes(2);
    // The size and blur preview measured while preparing go with the file.
    expect(mocks.uploadOwnerPhoto.mock.calls[0]).toMatchObject([
      "owner-token",
      "sierra-bakes",
      { name: "patio.jpg" },
      { caption: "Our patio", details: { width: 2000, height: 1500, blurDataUrl: "data:image/jpeg;base64,AAAA" } },
    ]);
    // A plain upload names no spot: it goes to the gallery.
    expect(mocks.uploadOwnerPhoto.mock.calls[0][3].spot).toBeUndefined();

    // The failed one stays in the list with its reason and a retry; the sent one leaves it.
    const queue = screen.getByRole("list", { name: "Photos to send" });
    expect(within(queue).queryByText("patio.jpg")).toBeNull();
    expect(within(queue).getByText("That file isn't a photo we can use.")).toBeTruthy();
    expect(within(queue).getByRole("button", { name: "Try again" })).toBeTruthy();

    // The sent one shows up as In review, and the result is announced.
    expect(screen.getByRole("heading", { name: "In review (1)" })).toBeTruthy();
    expect(screen.getByText("Our patio")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("1 photo sent.");
    expect(screen.getByRole("status").textContent).toContain("1 photo couldn't be uploaded.");
  });

  it("explains an iPhone photo it can't read, warns about a small one, and only sends usable ones", async () => {
    mocks.preparePhotoForUpload.mockImplementation(async (f: File) => {
      if (f.name.endsWith(".heic")) throw new ImageCheckError(IMAGE_MESSAGES.heic);
      return prepared(f, { warning: IMAGE_MESSAGES.small(900, 700) });
    });
    await renderPage();
    await pick(file("IMG_1.heic"), file("shop.jpg"));

    expect(screen.getByText(IMAGE_MESSAGES.heic)).toBeTruthy();
    expect(screen.getByText(IMAGE_MESSAGES.small(900, 700))).toBeTruthy();
    // Only the usable photo counts.
    expect(screen.getByRole("button", { name: "Send 1 photo for review" })).toBeTruthy();
  });

  it("won't send more than the in-review limit allows", async () => {
    mocks.listOwnerPhotos.mockResolvedValue(Array.from({ length: 20 }, (_, i) => pendingPhoto(i + 1)));
    await renderPage();
    await pick(file("one-more.jpg"));

    expect((screen.getByRole("button", { name: "Send 1 photo for review" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/already have 20 photos in review/)).toBeTruthy();
  });
});

describe("photo spots", () => {
  it("shows the main photo and owner portrait with a line about each, and the milestones only on Premium", async () => {
    await renderPage();
    expect(spot("Main photo").getByText("The big photo at the top of your listing, and on your card in search.")).toBeTruthy();
    expect(spot("Owner portrait").getByText('You, next to your story.')).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Milestone 1 photo" })).toBeNull();
    cleanup();

    await renderPage({ premium: true });
    for (const n of [1, 2, 3]) expect(spot(`Milestone ${n} photo`).getByText(`With milestone ${n} of your story.`)).toBeTruthy();
  });

  it("shows each photo once: in its spot, as the spot's photo in review, in the gallery or in a list", async () => {
    mocks.listOwnerPhotos.mockResolvedValue([
      ownerPhoto(1, "approved", "main", "Storefront"),
      ownerPhoto(2, "approved", "gallery", "Patio"),
      ownerPhoto(3, "pending", "main", "New storefront"),
      ownerPhoto(4, "rejected", "portrait", "Me, blurry"),
      ownerPhoto(5, "pending", "gallery", "Counter"),
      // The API may still send the note; it must not reach the page.
      { ...ownerPhoto(6, "rejected", "gallery", "Dark corner"), review_note: "Too dark, try daylight" } as OwnerPhoto,
    ]);
    await renderPage();

    const main = spot("Main photo");
    expect(main.getByRole("img", { name: "Storefront" })).toBeTruthy();
    expect(main.getByRole("img", { name: "New storefront" })).toBeTruthy();
    expect(main.getByText("In review")).toBeTruthy();
    expect(main.getByText("Your new photo replaces this one once it's approved.")).toBeTruthy();

    const portrait = spot("Owner portrait");
    expect(portrait.getByText("Not approved")).toBeTruthy();
    expect(portrait.getByText("We've emailed you the details.")).toBeTruthy();

    const gallery = within(screen.getByRole("region", { name: "Gallery (1)" }));
    expect(gallery.getByRole("img", { name: "Patio" })).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "In review (1)" })).getByText("Counter")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Not approved (1)" })).getByText("Dark corner")).toBeTruthy();
    expect(screen.queryByText(/Too dark/)).toBeNull();
    // Every photo can be deleted, wherever it shows.
    expect(screen.getAllByRole("button", { name: /^Delete / })).toHaveLength(6);
  });

  it("only says the owner was emailed about photos declined in review", async () => {
    mocks.listOwnerPhotos.mockResolvedValue([
      { ...ownerPhoto(1, "rejected", "gallery", "Declined"), review_emailed: true },
      { ...ownerPhoto(2, "rejected", "gallery", "Hidden long ago"), review_emailed: false },
      { ...ownerPhoto(3, "rejected", "portrait", "Old portrait"), review_emailed: false },
    ]);
    await renderPage();
    const list = within(screen.getByRole("region", { name: "Not approved (2)" }));
    expect(list.getByText("They aren't shown on your listing. We've emailed you about the ones declined in review. You can delete these, and upload a new photo whenever you're ready.")).toBeTruthy();
    const card = (caption: string) => within(list.getByText(caption).closest("li")!);
    expect(card("Declined").getByText("We've emailed you the details.")).toBeTruthy();
    expect(card("Hidden long ago").getByText("Not shown on your listing.")).toBeTruthy();
    expect(card("Hidden long ago").queryByText(/emailed/)).toBeNull();
    expect(spot("Owner portrait").getByText("Not shown on your listing.")).toBeTruthy();
    expect(spot("Owner portrait").queryByText(/emailed/)).toBeNull();
  });

  it("uploads into the spot it was picked for, then shows it there as in review", async () => {
    mocks.uploadOwnerPhoto.mockImplementation(async (_t: string, _s: string, _f: File, opts: { spot?: { placement: PhotoPlacement } }) =>
      ownerPhoto(30, "pending", opts.spot?.placement ?? null)
    );
    await renderPage();
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Choose an owner portrait"), { target: { files: [file("me.jpg")] } });
    });
    await act(async () => {
      fireEvent.click(spot("Owner portrait").getByRole("button", { name: "Send 1 photo for review" }));
    });

    // The spot, and the size and blur preview, go with the file.
    expect(mocks.uploadOwnerPhoto.mock.calls[0][3]).toMatchObject({ spot: { placement: "portrait" }, details: { width: 2000, height: 1500 } });
    expect(spot("Owner portrait").getByText("Your photo goes here once it's approved.")).toBeTruthy();
    // One photo waits per spot: the picker comes back if it's deleted.
    expect(screen.queryByLabelText("Choose an owner portrait")).toBeNull();
  });

  it("lets an admin who owns the business add a photo straight onto the listing", async () => {
    mocks.user = { ...mocks.user, accountType: "admin", ownsBusiness: true };
    mocks.uploadOwnerPhoto.mockResolvedValue(ownerPhoto(31, "approved", "main", "Counter"));
    await renderPage();
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Choose a main photo"), { target: { files: [file("counter.jpg")] } });
    });
    expect(spot("Main photo").queryByRole("button", { name: /for review/ })).toBeNull();
    await act(async () => {
      fireEvent.click(spot("Main photo").getByRole("button", { name: "Add photo" }));
    });
    expect(screen.getByRole("status").textContent).toBe("1 photo added to your listing.");
    expect(spot("Main photo").getByRole("img", { name: "Counter" })).toBeTruthy();
  });

  it("tells an admin who owns the business that their photos go live straight away, not that they're reviewed", async () => {
    mocks.user = { ...mocks.user, accountType: "admin", ownsBusiness: true };
    await renderPage();
    expect(screen.getByText(OWN_PHOTOS_LIVE_HELP)).toBeTruthy();
    expect(screen.queryByText(PHOTO_REVIEW_HELP)).toBeNull();
    expect(screen.queryByText(/reviewed|email you/)).toBeNull();
    cleanup();

    mocks.user = { ...mocks.user, accountType: "business", ownsBusiness: undefined };
    await renderPage();
    expect(screen.getByText(PHOTO_REVIEW_HELP)).toBeTruthy();
  });

  it("says the gallery's photos are in review below rather than that there are none", async () => {
    mocks.listOwnerPhotos.mockResolvedValue([pendingPhoto(1), pendingPhoto(2)]);
    await renderPage();
    const gallery = within(screen.getByRole("region", { name: "Gallery (0)" }));
    expect(gallery.getByText("No gallery photos on your listing yet. 2 photos are in review below.")).toBeTruthy();
    expect(screen.getByRole("region", { name: "In review (2)" })).toBeTruthy();
  });

  it("names uncaptioned photos by spot or position, so same-day uploads can be told apart", async () => {
    mocks.listOwnerPhotos.mockResolvedValue([
      ownerPhoto(1, "approved", "main"),
      ownerPhoto(2, "approved", "gallery"),
      ownerPhoto(3, "approved", "gallery"),
      ownerPhoto(4, "pending", "portrait"),
    ]);
    await renderPage();
    expect(spot("Main photo").getByRole("img", { name: "Main photo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Move Gallery photo 1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Move Gallery photo 2" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete Owner portrait (in review)" })).toBeTruthy();
    expect(screen.queryByText(/Photo uploaded/)).toBeNull();
  });

  it("goes straight to a spot linked from elsewhere (#spot-main)", async () => {
    window.location.hash = "#spot-main";
    Element.prototype.scrollIntoView = vi.fn();
    try {
      await renderPage();
      expect(document.activeElement).toBe(screen.getByRole("region", { name: "Main photo" }));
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

  it("moves a gallery photo to main with the keyboard-friendly Move list; the old main photo drops to the gallery", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Move Patio" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Use as main photo" }));
    });

    expect(mocks.moveOwnerPhoto).toHaveBeenCalledWith("owner-token", "sierra-bakes", 2, { placement: "main" });
    expect(spot("Main photo").getByRole("img", { name: "Patio" })).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Gallery (1)" })).getByRole("img", { name: "Storefront" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Now your main photo. The photo that was there is now in the gallery.");
    // Focus follows the photo, since the button that was used has gone.
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Main photo" }));
  });

  it("offers the milestones only on Premium", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Move Patio" }));
    expect(screen.queryByRole("button", { name: "Use for milestone 1" })).toBeNull();
    cleanup();

    await renderPage({ premium: true });
    fireEvent.click(screen.getByRole("button", { name: "Move Patio" }));
    expect(screen.getByRole("button", { name: "Use for milestone 3" })).toBeTruthy();
  });

  it("closes the Move list with Escape and puts focus back on Move", async () => {
    await renderPage();
    const toggle = screen.getByRole("button", { name: "Move Patio" });
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(screen.getByRole("button", { name: "Use as owner portrait" }), { key: "Escape" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle);
  });

  it("moves a photo dragged onto a spot", async () => {
    await renderPage();
    const dataTransfer = { types: [PHOTO_DRAG_TYPE], getData: () => "2", files: [] };
    await act(async () => {
      fireEvent.drop(screen.getByRole("region", { name: "Main photo" }), { dataTransfer });
    });
    expect(mocks.moveOwnerPhoto).toHaveBeenCalledWith("owner-token", "sierra-bakes", 2, { placement: "main" });
  });

  it("fills an empty spot from the approved photos", async () => {
    mocks.moveOwnerPhoto.mockResolvedValue({ photo: { ...photos[1], placement: "portrait" }, movedToGalleryId: null });
    await renderPage();
    fireEvent.click(spot("Owner portrait").getByRole("button", { name: "Use an approved photo" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Use as owner portrait: Patio" }));
    });
    expect(mocks.moveOwnerPhoto).toHaveBeenCalledWith("owner-token", "sierra-bakes", 2, { placement: "portrait" });
    expect(screen.getByRole("status").textContent).toBe("Now your owner portrait.");
  });

  it("says where each photo in the picker is now, and that taking one from another spot empties it", async () => {
    const milestone = ownerPhoto(5, "approved", "timeline", null, 1);
    mocks.listOwnerPhotos.mockResolvedValue([...photos, milestone]);
    mocks.moveOwnerPhoto.mockResolvedValue({ photo: { ...milestone, placement: "portrait", timeline_slot: null }, movedToGalleryId: null });
    await renderPage({ premium: true });
    fireEvent.click(spot("Owner portrait").getByRole("button", { name: "Use an approved photo" }));

    const fromMilestone = screen.getByRole("button", { name: "Use as owner portrait: Milestone 1 photo" });
    expect(fromMilestone.getAttribute("aria-describedby")).toBeTruthy();
    expect(within(fromMilestone).getByText("Now: Milestone 1")).toBeTruthy();
    expect(within(screen.getByRole("button", { name: "Use as owner portrait: Patio" })).getByText("Now: Gallery")).toBeTruthy();
    expect(screen.getByText("Choosing a photo moves it here. A photo used somewhere else leaves that location empty.")).toBeTruthy();

    await act(async () => {
      fireEvent.click(fromMilestone);
    });
    expect(screen.getByRole("status").textContent).toBe("Now your owner portrait. The milestone 1 photo location is empty now.");
    expect(spot("Milestone 1 photo").getByLabelText("Choose a photo for milestone 1")).toBeTruthy();
  });

  it("can't move a photo in review or not approved, and says why if the API refuses", async () => {
    mocks.listOwnerPhotos.mockResolvedValue([...photos, ownerPhoto(3, "pending", "gallery", "Counter"), ownerPhoto(4, "rejected", "gallery", "Dark")]);
    mocks.moveOwnerPhoto.mockRejectedValue(new ApiError(409, "Your photos changed while this one was moving. Reload the page and try again."));
    await renderPage();
    expect(screen.queryByRole("button", { name: "Move Counter" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Move Dark" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Move Patio" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Use as main photo" }));
    });
    expect(screen.getByRole("status").textContent).toBe("Your photos changed while this one was moving. Reload the page and try again.");
    expect(spot("Main photo").getByRole("img", { name: "Storefront" })).toBeTruthy();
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
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Move Window earlier" }));
      });
      expect(mocks.reorderOwnerPhotos).toHaveBeenCalledWith("owner-token", "sierra-bakes", [12, 11, 13]);
      expect((screen.getByRole("button", { name: "Move Counter later" }) as HTMLButtonElement).disabled).toBe(true);
    });

    it("saves where an approved photo's frame centers it", async () => {
      mocks.setOwnerPhotoFocus.mockResolvedValue(ownerPhoto(1, "approved", "main", "Storefront"));
      await renderPage();
      fireEvent.click(spot("Main photo").getByRole("button", { name: "Adjust Storefront" }));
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
