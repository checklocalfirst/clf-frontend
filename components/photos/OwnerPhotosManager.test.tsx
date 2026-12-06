// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import { IMAGE_MESSAGES, ImageCheckError, type PreparedPhoto } from "@/lib/compressImage";
import type { OwnerPhoto } from "@/lib/photos/model";
import OwnerPhotosManager from "./OwnerPhotosManager";

const mocks = vi.hoisted(() => ({
  listOwnerPhotos: vi.fn(),
  uploadOwnerPhoto: vi.fn(),
  deleteOwnerPhoto: vi.fn(),
  preparePhotoForUpload: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ useToken: () => "owner-token" }));
vi.mock("@/lib/photos/ownerPhotos", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/photos/ownerPhotos")>()),
  listOwnerPhotos: mocks.listOwnerPhotos,
  uploadOwnerPhoto: mocks.uploadOwnerPhoto,
  deleteOwnerPhoto: mocks.deleteOwnerPhoto,
}));
vi.mock("@/lib/compressImage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/compressImage")>()),
  preparePhotoForUpload: mocks.preparePhotoForUpload,
}));

function file(name: string): File {
  return new File([new Uint8Array(10)], name, { type: "image/jpeg" });
}

function prepared(f: File, extra: Partial<PreparedPhoto> = {}): PreparedPhoto {
  const details = { width: 2000, height: 1500, thumbnail: null, blurDataUrl: "data:image/jpeg;base64,AAAA" };
  return { file: f, width: 2000, height: 1500, warning: null, converted: false, resized: false, details, ...extra };
}

function pendingPhoto(id: number, caption: string | null = null): OwnerPhoto {
  return {
    id,
    status: "pending",
    placement: null,
    photo_type: null,
    preview_url: `https://example.test/signed/${id}.jpg`,
    caption,
    created_at: "2026-12-06T10:00:00Z",
  };
}

async function renderPage() {
  render(
    <ToastProvider>
      <OwnerPhotosManager slug="sierra-bakes" />
    </ToastProvider>
  );
  await act(async () => {}); // let the photo list load
}

async function pick(...files: File[]) {
  await act(async () => {
    fireEvent.change(screen.getByLabelText("Choose photos"), { target: { files } });
  });
}

beforeEach(() => {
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
