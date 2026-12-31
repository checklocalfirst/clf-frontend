// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import PhotoSpotsProvider from "@/components/photos/PhotoSpotsProvider";
import type { PreparedPhoto } from "@/lib/compressImage";
import { readOwnerListing } from "@/lib/listing/types";
import { WizardContext, type WizardValue } from "../wizard/WizardContext";
import TimelineStep from "./TimelineStep";

// The timeline step with its photo spots (PLAN §13), as ListingWizard renders it.

const mocks = vi.hoisted(() => ({ updateListing: vi.fn(), listOwnerPhotos: vi.fn() }));

vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useToken: () => "owner-token",
  useAuth: () => ({ user: { user_id: "owner-1", email: "owner@example.com", accountType: "business", access_token: "owner-token" } }),
}));
vi.mock("@/lib/listing/owner", () => ({ updateListing: mocks.updateListing }));
vi.mock("@/lib/photos/ownerPhotos", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/photos/ownerPhotos")>()),
  listOwnerPhotos: mocks.listOwnerPhotos,
}));
vi.mock("@/lib/compressImage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/compressImage")>()),
  preparePhotoForUpload: async (file: File): Promise<PreparedPhoto> => ({
    file,
    width: 2000,
    height: 1500,
    warning: null,
    converted: false,
    resized: false,
    details: { width: 2000, height: 1500, thumbnail: null, blurDataUrl: null },
  }),
}));
// The live preview draws the whole listing; it has its own tests.
vi.mock("@/components/photos/OwnerDraftPreview", () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const listing = readOwnerListing({ id: 1, slug: "high-desert", name: "High Desert", business_tier: "premium" });

async function renderTimelineStep() {
  mocks.listOwnerPhotos.mockResolvedValue([]);
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:preview");
  const value: WizardValue = {
    listing,
    token: "owner-token",
    step: "timeline",
    nextHref: "/dashboard/listing/discount",
    backHref: null,
    refresh: vi.fn(async () => {}),
    finish: vi.fn(async () => {}),
  };
  render(
    <ToastProvider>
      <WizardContext.Provider value={value}>
        <PhotoSpotsProvider slug={listing.slug} premium>
          <TimelineStep />
        </PhotoSpotsProvider>
      </WizardContext.Provider>
    </ToastProvider>
  );
  await act(async () => {});
}

describe("timeline step photo spots", () => {
  it("has a photo spot with each milestone", async () => {
    await renderTimelineStep();
    for (const n of [1, 2, 3]) {
      expect(screen.getByRole("region", { name: `Milestone ${n} photo` })).toBeTruthy();
    }
  });

  it("doesn't save the step when Enter is pressed in a photo's caption", async () => {
    await renderTimelineStep();
    const file = new File([new Uint8Array(10)], "opening-day.jpg", { type: "image/jpeg" });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Choose a photo for milestone 1"), { target: { files: [file] } });
    });
    const spot = within(screen.getByRole("region", { name: "Milestone 1 photo" }));
    const caption = spot.getByLabelText("Caption (optional)");
    expect(caption.closest("form")).not.toBeNull(); // the spot sits inside the step's form
    // A browser submits a form on Enter unless keydown's default is prevented. jsdom doesn't
    // do that implicit submit, so check the default is prevented.
    const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    caption.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    expect(mocks.updateListing).not.toHaveBeenCalled();
  });
});
