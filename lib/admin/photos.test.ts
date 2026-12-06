import { describe, expect, it } from "vitest";
import { queueRows, readReviewOutcome, type QueuedPhoto } from "./photos";

describe("readReviewOutcome", () => {
  it("reads results and emails", () => {
    expect(
      readReviewOutcome({
        results: [
          { photo_id: 1, ok: true },
          { photo_id: 2, ok: false, error: "File missing" },
        ],
        emails: [{ business_id: 10, sent: true }],
      })
    ).toEqual({
      results: [
        { photo_id: 1, ok: true, error: null },
        { photo_id: 2, ok: false, error: "File missing" },
      ],
      emails: [{ business_id: 10, sent: true, error: null }],
    });
  });

  it("copes with a bare array using id/success", () => {
    expect(readReviewOutcome([{ id: 5, success: true }, { id: 6, error: "Gone" }]).results).toEqual([
      { photo_id: 5, ok: true, error: null },
      { photo_id: 6, ok: false, error: "Gone" },
    ]);
  });
});

describe("queueRows", () => {
  const photo: QueuedPhoto = {
    id: 1,
    business: { id: 2, name: "Example", slug: "example" },
    preview_url: null,
    caption: null,
    uploaded_at: "2026-12-06T00:00:00Z",
  };

  it("reads the paginated queue the API sends", () => {
    expect(queueRows({ data: [photo], pagination: { page: 1, limit: 50, total: 1, totalPages: 1 } })).toEqual([photo]);
  });

  it("still reads a bare array", () => {
    expect(queueRows([photo])).toEqual([photo]);
  });
});
