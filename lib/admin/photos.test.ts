import { describe, expect, it } from "vitest";
import { readReviewOutcome } from "./photos";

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
