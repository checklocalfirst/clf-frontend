// @vitest-environment jsdom
// A business's Photos tab (admin): uploading, moving photos between spots, hiding a live
// photo, and what the notes under declined or hidden photos say.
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
}));

vi.mock("@/lib/auth", () => ({
  useToken: () => "admin-token",
  // useApiResource follows who is signed in.
  useAuth: () => ({ user: { user_id: "admin-1", access_token: "admin-token" } }),
}));
vi.mock("@/components/dashboard/AdminBusinessContext", () => ({ useAdminBusiness: () => ({ business: { id: 12, name: "Juniper Lane" } }) }));
vi.mock("@/lib/compressImage", async (importOriginal) => ({ ...(await importOriginal<object>()), describePhoto: vi.fn().mockResolvedValue(null) }));
vi.mock("@/lib/admin/photos", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/admin/photos")>()), ...api }));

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

/** The card of the photo with this id (its Spot select has the id photo-spot-<id>). */
const card = (id: number) => screen.getByLabelText("Spot", { selector: `#photo-spot-${id}` }).closest("div.bg-white") as HTMLElement;

describe("AdminBusinessPhotosPage", () => {
  it("names spots as the Reviews page does", () => {
    const spots = screen.getByLabelText("Spot", { selector: "#photo-spot-1" }) as HTMLSelectElement;
    expect([...spots.options].map((option) => option.textContent)).toEqual([
      "Main photo",
      "Owner portrait",
      "Gallery",
      "Milestone 1 photo",
      "Milestone 2 photo",
      "Milestone 3 photo",
    ]);
    expect(spots.value).toBe("main");
    expect((screen.getByLabelText("Spot", { selector: "#photo-spot-2" }) as HTMLSelectElement).value).toBe("timeline-2");
  });

  it("says a taken spot's photo moves to the gallery, and moves without deleting anything", async () => {
    api.updatePhoto.mockResolvedValue(photo({ id: 2, photo_type: "listing" }));
    fireEvent.change(screen.getByLabelText("Spot", { selector: "#photo-spot-2" }), { target: { value: "main" } });
    expect(screen.getByText("This business already has a main photo. Saving moves that one to the gallery.")).toBeTruthy();

    await act(async () => {
      fireEvent.click(within(card(2)).getByRole("button", { name: "Save" }));
    });

    expect(api.updatePhoto).toHaveBeenCalledWith("admin-token", 2, { photo_type: "listing" });
    expect(api.deletePhoto).not.toHaveBeenCalled();
    // Read again, to show the old main photo in the gallery.
    expect(api.listAdminPhotos).toHaveBeenCalledTimes(2);
  });

  it("asks before hiding a live photo, and only hides it once confirmed", async () => {
    api.approvePhoto.mockResolvedValue(photo({ id: 1, approved: false, status: "rejected" }));
    const toggle = within(card(1)).getByRole("switch");
    await act(async () => {
      fireEvent.click(toggle);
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
    expect(screen.getByRole("link", { name: "Reviews page" }).getAttribute("href")).toBe("/admin/reviews?type=photos");
    expect(screen.queryByText(/Photo review page/)).toBeNull();
  });
});
