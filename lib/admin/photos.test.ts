import { afterEach, describe, expect, it, vi } from "vitest";
import { listPhotoQueue, readReviewOutcome } from "./photos";

const apiFetch = vi.hoisted(() => vi.fn());
vi.mock("../api", () => ({ apiFetch }));

afterEach(() => apiFetch.mockReset());

describe("listPhotoQueue", () => {
  it("reads every page of the paged queue, in order", async () => {
    const photo = (id: number) => ({ id, business: { id: 1, name: "B", slug: "b" }, preview_url: null, caption: null, uploaded_at: "2026-12-06T00:00:00Z" });
    apiFetch
      .mockResolvedValueOnce({ data: [photo(1), photo(2)], pagination: { page: 1, limit: 100, total: 3, totalPages: 2 } })
      .mockResolvedValueOnce({ data: [photo(3)], pagination: { page: 2, limit: 100, total: 3, totalPages: 2 } });

    expect((await listPhotoQueue("t")).map((p) => p.id)).toEqual([1, 2, 3]);
    expect(apiFetch).toHaveBeenCalledTimes(2);
    expect(apiFetch.mock.calls[1]![0]).toContain("page=2");
  });
});

describe("readReviewOutcome", () => {
  it("reads results and emails", () => {
    expect(
      readReviewOutcome({
        results: [
          { photo_id: 1, ok: true },
          { photo_id: 2, ok: false, error: "File missing", code: "PHOTO_ALREADY_REVIEWED" },
        ],
        emails: [{ business_id: 10, sent: true }],
      })
    ).toEqual({
      results: [
        { photo_id: 1, ok: true, error: null, code: null },
        { photo_id: 2, ok: false, error: "File missing", code: "PHOTO_ALREADY_REVIEWED" },
      ],
      emails: [{ business_id: 10, sent: true, error: null }],
    });
  });

  it("copes with a bare array using id/success", () => {
    expect(readReviewOutcome([{ id: 5, success: true }, { id: 6, error: "Gone" }]).results).toEqual([
      { photo_id: 5, ok: true, error: null, code: null },
      { photo_id: 6, ok: false, error: "Gone", code: null },
    ]);
  });
});
