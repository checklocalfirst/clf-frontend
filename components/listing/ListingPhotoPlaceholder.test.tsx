// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ListingPhotoPlaceholder, { photoPlaceholderText } from "./ListingPhotoPlaceholder";

afterEach(cleanup);

describe("ListingPhotoPlaceholder", () => {
  it('says "Photo in review" when the owner has a photo waiting for the team', () => {
    render(<ListingPhotoPlaceholder listing={{ has_photos_in_review: true }} />);
    expect(screen.getByText("Photo in review")).toBeTruthy();
    expect(screen.queryByText("Photos coming soon")).toBeNull();
  });

  it('says "Photos coming soon" when nothing is in review', () => {
    render(<ListingPhotoPlaceholder listing={{ has_photos_in_review: false }} />);
    expect(screen.getByText("Photos coming soon")).toBeTruthy();
    expect(screen.queryByText("Photo in review")).toBeNull();
  });

  it("treats a missing flag (older API) as nothing in review", () => {
    expect(photoPlaceholderText({})).toBe("Photos coming soon");
    expect(photoPlaceholderText({ has_photos_in_review: null })).toBe("Photos coming soon");
  });

  it("keeps the words for screen readers on tiny thumbnails", () => {
    render(<ListingPhotoPlaceholder listing={{ has_photos_in_review: true }} size="thumb" />);
    expect(screen.getByText("Photo in review").className).toContain("sr-only");
  });
});
