// @vitest-environment jsdom
// A business's Photos tab (admin): uploading, moving photos between spots, hiding a live
// photo, and what the notes under declined or hidden photos say.
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import type { AdminPhoto } from "@/lib/admin/photos";
import AdminBusinessPhotosPage from "./page";

const api = vi.hoisted(() => ({
  listAdminPhotos: vi.fn(),
  listPhotoQueue: vi.fn(),
  uploadPhoto: vi.fn(),
  approvePhoto: vi.fn(),
  updatePhoto: vi.fn(),
  deletePhoto: vi.fn(),
  reorderAdminPhotos: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  useToken: () => "admin-token",
  // useApiResource follows who is signed in.
  useAuth: () => ({ user: { user_id: "admin-1", access_token: "admin-token" } }),
}));
vi.mock("@/components/dashboard/AdminBusinessContext", () => ({ useAdminBusiness: () => ({ business: { id: 12, name: "Juniper Lane", slug: "juniper", business_tier: "premium", timeline_year_2: 2019, timeline_description_2: "A bigger shop", services: [] } }) }));
vi.mock("@/lib/compressImage", async (importOriginal) => ({ ...(await importOriginal<object>()), describePhoto: vi.fn().mockResolvedValue(null) }));
vi.mock("@/lib/admin/photos", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/admin/photos")>()), ...api }));
vi.mock("@/lib/admin/discounts", () => ({ listBusinessDiscounts: vi.fn().mockResolvedValue([]) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
// The frame draws into an <iframe>, which jsdom doesn't lay out: here the listing is on the page itself.
vi.mock("@/components/listing/ListingFrame", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

function photo(overrides: Partial<AdminPhoto>): AdminPhoto {
  return {
    id: 1,
    business_id: 12,
    photo_url: "https://example.test/1.jpg",
    photo_type: "gallery",
    timeline_slot: null,
    display_order: 0,
    approved: true,
    status: "approved",
    created_at: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

const PHOTOS = [
  photo({ id: 1, photo_type: "listing" }),
  photo({ id: 2, photo_type: "timeline", timeline_slot: 2 }),
  // Declined in review: private, the note was emailed.
  photo({ id: 3, photo_url: null, approved: false, status: "rejected", review_note: "Too dark." }),
  // Hidden by an admin before the review system (migration 042): no email was sent.
  photo({ id: 4, approved: false, status: "rejected", review_note: "Hidden before the review system" }),
  // The gallery, stored out of id order.
  photo({ id: 5, display_order: 1 }),
  photo({ id: 6, display_order: 0 }),
  photo({ id: 7, display_order: 2 }),
];

async function renderPage() {
  await act(async () => {
    render(
      <ToastProvider>
        <AdminBusinessPhotosPage />
      </ToastProvider>
    );
  });
}

beforeEach(async () => {
  api.listAdminPhotos.mockResolvedValue(PHOTOS);
  api.listPhotoQueue.mockResolvedValue([]);
  await renderPage();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/** A place on the listing. */
const place = (name: string) => within(screen.getByRole("group", { name }));
/** Opens a photo's "Adjust, move or delete". */
const change = (name: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp(`delete: ${name}$`) }));
const galleryOrder = () =>
  [...screen.getByRole("list", { name: "Gallery, in listing order" }).querySelectorAll("[data-photo-id]")].map((el) => Number(el.getAttribute("data-photo-id")));

/** A drag of photo `id`, as the browser hands it to dragover and drop. */
function dragData(id: number) {
  return { dataTransfer: { types: ["application/x-clf-photo"], getData: () => String(id), dropEffect: "" } };
}

describe("AdminBusinessPhotosPage", () => {
  it("shows the listing with each photo in its place, and a box where one is missing", () => {
    expect(place("Main photo").getByRole("img", { name: "Main photo" })).toBeTruthy();
    expect(place("Milestone 2 photo").getByRole("img", { name: "Milestone 2 photo" })).toBeTruthy();
    expect(galleryOrder()).toEqual([6, 5, 7]);
    expect(place("Logo").getByText(/Drag logo here/).textContent).toBe("Drag logo here, or browse");
    expect(place("Logo").getByLabelText("Choose your logo")).toBeTruthy();
    // Examples where photos are missing, as owners see them: here the feature photo.
    expect(place("Feature photo").getByText("Example")).toBeTruthy();
    expect(screen.getByText("Not on the listing (2)")).toBeTruthy();
  });

  it("moves a photo between gallery photos by dragging, and saves the whole order", async () => {
    api.reorderAdminPhotos.mockResolvedValue(PHOTOS);
    const first = screen.getByRole("list", { name: "Gallery, in listing order" }).querySelector('[data-photo-id="6"]')!;
    // jsdom has no layout: every box is 0 wide, so a drop lands before the tile.
    await act(async () => {
      fireEvent.dragOver(first, dragData(7));
      fireEvent.drop(first, dragData(7));
    });
    expect(api.reorderAdminPhotos).toHaveBeenCalledWith("admin-token", 12, [7, 6, 5]);
    expect(api.updatePhoto).not.toHaveBeenCalled();
  });

  it("moves a gallery photo with its Earlier and Later buttons too", async () => {
    api.reorderAdminPhotos.mockResolvedValue(PHOTOS);
    change("Gallery photo 1");
    change("Gallery photo 2");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Move Gallery photo 2 later" }));
    });
    expect(api.reorderAdminPhotos).toHaveBeenCalledWith("admin-token", 12, [6, 7, 5]);
    expect((screen.getByRole("button", { name: "Move Gallery photo 1 earlier" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("puts a photo dropped on a spot in that spot, moving the one there to the gallery without deleting it", async () => {
    api.updatePhoto.mockResolvedValue(photo({ id: 6, photo_type: "owner" }));
    const ownerSpot = document.querySelector('[data-spot="portrait"]')!;
    await act(async () => {
      fireEvent.dragOver(ownerSpot, dragData(6));
      fireEvent.drop(ownerSpot, dragData(6));
    });
    expect(api.updatePhoto).toHaveBeenCalledWith("admin-token", 6, { photo_type: "owner" });
    expect(api.deletePhoto).not.toHaveBeenCalled();
    // Read again, to show where everything is now.
    expect(api.listAdminPhotos).toHaveBeenCalledTimes(2);
  });

  it("drags a photo from a spot into the gallery where it's dropped", async () => {
    api.updatePhoto.mockResolvedValue(photo({ id: 2 }));
    api.reorderAdminPhotos.mockResolvedValue(PHOTOS);
    const second = screen.getByRole("list", { name: "Gallery, in listing order" }).querySelector('[data-photo-id="5"]')!;
    await act(async () => {
      fireEvent.dragOver(second, dragData(2));
      fireEvent.drop(second, dragData(2));
    });
    expect(api.updatePhoto).toHaveBeenCalledWith("admin-token", 2, { photo_type: "gallery" });
    expect(api.reorderAdminPhotos).toHaveBeenCalledWith("admin-token", 12, [6, 2, 5, 7]);
  });

  it("Adjust saves where the frame centers the photo, and Back to the middle clears it", async () => {
    api.updatePhoto.mockResolvedValue(photo({ id: 6, focal_x: 46, focal_y: 50 }));
    change("Gallery photo 1");
    fireEvent.click(screen.getByRole("button", { name: "Adjust Gallery photo 1" }));
    const dialog = screen.getByRole("dialog", { name: "Adjust Gallery photo 1" });
    const frame = within(dialog).getByRole("img", { name: /Gallery photo 1, shown square/ });
    // The arrow moves the photo left, showing more of its right side.
    fireEvent.keyDown(frame, { key: "ArrowLeft" });
    fireEvent.keyDown(frame, { key: "ArrowLeft", shiftKey: true });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    });
    expect(api.updatePhoto).toHaveBeenCalledWith("admin-token", 6, { focal_x: 62, focal_y: 50, focal_zoom: null });
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Adjust Gallery photo 1" }));
    const again = screen.getByRole("dialog");
    fireEvent.click(within(again).getByRole("button", { name: "Back to the middle" }));
    await act(async () => {
      fireEvent.click(within(again).getByRole("button", { name: "Save" }));
    });
    expect(api.updatePhoto).toHaveBeenLastCalledWith("admin-token", 6, { focal_x: null, focal_y: null, focal_zoom: null });
  });

  it("Adjust zooms in, so even a photo the frame's shape can be moved inside it", async () => {
    api.updatePhoto.mockResolvedValue(photo({ id: 6 }));
    change("Gallery photo 1");
    fireEvent.click(screen.getByRole("button", { name: "Adjust Gallery photo 1" }));
    const dialog = screen.getByRole("dialog", { name: "Adjust Gallery photo 1" });
    fireEvent.change(within(dialog).getByRole("slider", { name: /Zoom/ }), { target: { value: "200" } });
    fireEvent.keyDown(within(dialog).getByRole("img", { name: /Gallery photo 1/ }), { key: "ArrowUp", shiftKey: true });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    });
    expect(api.updatePhoto).toHaveBeenCalledWith("admin-token", 6, { focal_x: 50, focal_y: 60, focal_zoom: 200 });
  });

  it("uploads a photo file dragged from the computer into the spot it's dropped on", async () => {
    api.uploadPhoto.mockResolvedValue(photo({ id: 20, photo_type: "owner" }));
    const file = new File([new Uint8Array(10)], "me.jpg", { type: "image/jpeg" });
    const ownerSpot = document.querySelector('[data-spot="portrait"]')!;
    const dataTransfer = { types: ["Files"], files: [file], getData: () => "" };
    await act(async () => {
      fireEvent.dragOver(ownerSpot, { dataTransfer });
      fireEvent.drop(ownerSpot, { dataTransfer });
    });
    expect(api.uploadPhoto).toHaveBeenCalledWith("admin-token", 12, file, "owner", undefined, undefined, null);
  });

  it("uploads files dropped between gallery photos, and puts them there", async () => {
    api.uploadPhoto.mockResolvedValue(photo({ id: 21 }));
    api.reorderAdminPhotos.mockResolvedValue(PHOTOS);
    const file = new File([new Uint8Array(10)], "shelf.png", { type: "image/png" });
    const second = screen.getByRole("list", { name: "Gallery, in listing order" }).querySelector('[data-photo-id="5"]')!;
    const dataTransfer = { types: ["Files"], files: [file], getData: () => "" };
    await act(async () => {
      fireEvent.dragOver(second, { dataTransfer });
      fireEvent.drop(second, { dataTransfer });
    });
    // New gallery photos are numbered after the last one (order 3), then moved where they were dropped.
    expect(api.uploadPhoto).toHaveBeenCalledWith("admin-token", 12, file, "gallery", 3, undefined, null);
    expect(api.reorderAdminPhotos).toHaveBeenCalledWith("admin-token", 12, [6, 21, 5, 7]);
  });

  it("says what to do with a dropped file that isn't a photo, and uploads nothing", async () => {
    const file = new File(["hi"], "notes.pdf", { type: "application/pdf" });
    const mainSpot = document.querySelector('[data-spot="main"]')!;
    await act(async () => {
      fireEvent.drop(mainSpot, { dataTransfer: { types: ["Files"], files: [file], getData: () => "" } });
    });
    expect(api.uploadPhoto).not.toHaveBeenCalled();
    expect(screen.getByText("That isn't a photo this page can use. Drop a JPEG, PNG, WebP or GIF image.")).toBeTruthy();
  });

  it("adds several chosen photos to the gallery, showing each in place while it uploads", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:a");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    let finish = () => {};
    api.uploadPhoto
      .mockImplementationOnce(() => new Promise((resolve) => (finish = () => resolve(photo({ id: 30 })))))
      .mockResolvedValueOnce(photo({ id: 31 }));
    const files = ["a.jpg", "b.jpg"].map((name) => new File([new Uint8Array(10)], name, { type: "image/jpeg" }));
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Choose photos"), { target: { files } });
    });
    expect(place("Gallery").getByText("Adding…")).toBeTruthy();
    await act(async () => finish());
    expect(api.uploadPhoto.mock.calls.map((call) => [(call[2] as File).name, call[3], call[4]])).toEqual([
      ["a.jpg", "gallery", 3],
      ["b.jpg", "gallery", 4],
    ]);
    expect(screen.queryByText("Adding…")).toBeNull();
  });

  it("asks before hiding a live photo, and only hides it once confirmed", async () => {
    api.approvePhoto.mockResolvedValue(photo({ id: 1, approved: false, status: "rejected" }));
    change("Main photo");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Hide Main photo" }));
    });
    expect(api.approvePhoto).not.toHaveBeenCalled();
    // The app's in-page confirm (ConfirmDialog), not window.confirm.
    expect(screen.getByText("Hide this photo?")).toBeTruthy();
    expect(screen.getByText("It stops showing on the public listing right away. You can turn it back on here.")).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Hide photo" }));
    });
    expect(api.approvePhoto).toHaveBeenCalledWith("admin-token", 1, false);
  });

  it("labels a declined photo's note as sent to the owner, and a hidden photo's note as a note", () => {
    expect(screen.getByText("Note sent to the owner: Too dark.")).toBeTruthy();
    expect(screen.getByText("Note: Hidden before the review system")).toBeTruthy();
  });

  it("points at the Reviews page for photos in review", async () => {
    cleanup();
    api.listPhotoQueue.mockResolvedValue([
      { id: 9, business: { id: 12, name: "Juniper Lane", slug: "juniper" }, preview_url: null, full_url: null, caption: null, uploaded_at: "2026-12-04T09:00:00Z", placement: "gallery", timeline_slot: null },
    ]);
    await renderPage();
    expect(screen.getByRole("link", { name: "Approve tab on the listings board" }).getAttribute("href")).toBe("/admin/team/listings?tab=approve&type=photos");
    expect(screen.queryByText(/Photo review page/)).toBeNull();
  });
});
