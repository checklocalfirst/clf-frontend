// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import FileUpload from "./FileUpload";

afterEach(cleanup);

const file = () => new File(["x"], "shop.jpg", { type: "image/jpeg" });

async function choose(input: HTMLElement) {
  await act(async () => {
    fireEvent.change(input, { target: { files: [file()] } });
  });
}

async function submit() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Upload Photo" }));
  });
}

describe("FileUpload", () => {
  it("sends the chosen spot, then empties itself once the photo is saved", async () => {
    const onUpload = vi.fn().mockResolvedValue(true);
    render(<FileUpload onUpload={onUpload} uploading={false} />);
    await choose(screen.getByLabelText("Photo"));
    fireEvent.change(screen.getByLabelText("Spot"), { target: { value: "timeline-2" } });
    await submit();

    expect(onUpload).toHaveBeenCalledWith(expect.any(File), "timeline", undefined, 2);
    // Nothing left to send twice.
    expect(screen.getByRole("button", { name: "Upload Photo" })).toHaveProperty("disabled", true);
    expect(screen.queryByAltText("Preview")).toBeNull();
    expect(screen.getByLabelText("Photo")).toHaveProperty("value", "");
  });

  it("keeps the photo when the upload failed, to try again", async () => {
    const onUpload = vi.fn().mockResolvedValue(false);
    render(<FileUpload onUpload={onUpload} uploading={false} />);
    await choose(screen.getByLabelText("Photo"));
    await submit();
    expect(onUpload).toHaveBeenCalledWith(expect.any(File), "gallery", undefined, undefined);
    expect(screen.getByRole("button", { name: "Upload Photo" })).toHaveProperty("disabled", false);
  });

  it("says when the chosen spot already has a photo, which then moves to the gallery", () => {
    render(<FileUpload onUpload={vi.fn()} uploading={false} existingPhotos={[{ photo_type: "listing", timeline_slot: null }]} />);
    expect(screen.queryByText(/already has a/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Spot"), { target: { value: "main" } });
    expect(screen.getByText("This business already has a main photo. Uploading moves that one to the gallery.")).toBeTruthy();
  });
});
