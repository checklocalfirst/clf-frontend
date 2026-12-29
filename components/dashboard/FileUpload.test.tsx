// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import FileUpload from "./FileUpload";

vi.mock("@/lib/compressImage", async (importOriginal) => ({ ...(await importOriginal<object>()), describePhoto: vi.fn().mockResolvedValue(null) }));

let made = 0;
beforeEach(() => {
  made = 0;
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:${++made}`);
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});
afterEach(cleanup);

const file = (name = "shop.jpg", type = "image/jpeg") => new File(["x"], name, { type });

async function choose(label: string, ...files: File[]) {
  await act(async () => {
    fireEvent.change(screen.getByLabelText(label), { target: { files } });
  });
}
async function submit(name = "Add to listing") {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}
const setLocation = (value: string) => fireEvent.change(screen.getByLabelText("Location"), { target: { value } });

describe("FileUpload", () => {
  it("sends the photo to the chosen location, then empties itself once it's saved", async () => {
    const onUpload = vi.fn().mockResolvedValue([]);
    render(<FileUpload onUpload={onUpload} uploading={false} />);
    setLocation("timeline-2");
    const photo = file();
    await choose("Choose a photo", photo);
    expect(screen.getByAltText("shop.jpg")).toBeTruthy();
    await submit();

    expect(onUpload).toHaveBeenCalledWith([photo], { placement: "timeline", slot: 2 });
    // Nothing left to send twice.
    expect(screen.getByRole("button", { name: "Add to listing" })).toHaveProperty("disabled", true);
    expect(screen.queryByAltText("shop.jpg")).toBeNull();
  });

  it("keeps only the photos that weren't saved, to try again", async () => {
    const [a, b] = [file("a.jpg"), file("b.jpg")];
    render(<FileUpload onUpload={vi.fn().mockResolvedValue([b])} uploading={false} />);
    await choose("Choose photos", a, b);
    await submit("Add 2 photos to listing");
    expect(screen.queryByAltText("a.jpg")).toBeNull();
    expect(screen.getByAltText("b.jpg")).toBeTruthy();
  });

  it("previews the chosen photos in their location, with the logo first in the list", async () => {
    const renderPreview = vi.fn(() => null);
    render(<FileUpload onUpload={vi.fn()} uploading={false} renderPreview={renderPreview} />);
    expect(screen.getByLabelText("Location").querySelector("option")?.textContent).toBe("Logo");
    await choose("Choose photos", file("a.jpg"), file("b.jpg"));
    expect(renderPreview).toHaveBeenLastCalledWith({ placement: "gallery" }, [expect.objectContaining({ url: "blob:1" }), expect.objectContaining({ url: "blob:2" })]);
    setLocation("main");
    expect(renderPreview).toHaveBeenLastCalledWith({ placement: "main" }, [expect.objectContaining({ url: "blob:1" })]);
    expect(screen.getByText("Only one photo fits here, so just the first will be added.")).toBeTruthy();
  });

  it("says what happens to the photo or logo already there", () => {
    render(
      <FileUpload
        onUpload={vi.fn()}
        uploading={false}
        existingPhotos={[
          { photo_type: "listing", timeline_slot: null },
          { photo_type: "logo", timeline_slot: null },
        ]}
      />
    );
    expect(screen.queryByText(/This replaces/)).toBeNull();
    setLocation("main");
    expect(screen.getByText("This replaces the main photo they have now, which moves to the gallery.")).toBeTruthy();
    setLocation("logo");
    expect(screen.getByText("This replaces the logo they have now.")).toBeTruthy();
  });

  it("says which files work when one doesn't", async () => {
    render(<FileUpload onUpload={vi.fn()} uploading={false} />);
    await choose("Choose photos", file("notes.pdf", "application/pdf"));
    expect(screen.getByRole("alert").textContent).toBe("Only JPEG, PNG, WebP or GIF photos work here.");
  });
});
