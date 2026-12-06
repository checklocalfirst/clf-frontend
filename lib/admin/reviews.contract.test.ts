/**
 * The real response shape, through the real fetcher. reviews.fixture.json is what
 * GET /admin/reviews returned on clf-dev (signed photo URLs replaced), so this catches
 * the website and the API disagreeing about the envelope or the fields, which mocks on
 * each side can't. Refresh it from a running API when the response changes.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import fixture from "./reviews.fixture.json";
import { getReviewQueue, readReviewBatchOutcome } from "./reviews";

afterEach(() => vi.unstubAllGlobals());

function serve(body: unknown) {
  const fetch = vi.fn(async () => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("GET /admin/reviews, as the API sends it", () => {
  it("reads every card, photo and edit, and the counts", async () => {
    const fetch = serve(fixture);

    const queue = await getReviewQueue("admin-token");

    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/admin\/reviews$/), expect.anything());
    const raw = fixture.data.cards;
    expect(queue.cards.map((card) => card.business.id)).toEqual(raw.map((card) => card.business.id));
    expect(queue.cards.map((card) => [card.listing !== null, card.photos.length, card.text_edits.length])).toEqual(
      raw.map((card) => [card.listing !== null, card.photos.length, card.text_edits.length])
    );
    expect(queue.counts).toEqual(fixture.data.counts);

    const listing = queue.cards.find((card) => card.listing)!.listing!;
    expect(listing.completeness?.items.length).toBeGreaterThan(0);
    const edit = queue.cards.flatMap((card) => card.text_edits)[0];
    expect(edit.owner_value).not.toBe("");
    expect(edit.submitted_at).toMatch(/^\d{4}-/);
    const photo = queue.cards.flatMap((card) => card.photos)[0];
    expect(photo.business.id).toBeGreaterThan(0);
    expect(photo.uploaded_at).toMatch(/^\d{4}-/);
  });
});

describe("POST /admin/reviews, as the API sends it", () => {
  it("reads per-kind results and the emails", () => {
    // The shape of reviewBatch() in the API (modules/reviews/reviews.service.ts).
    const data = {
      results: {
        listings: [{ business_id: 13, ok: true }],
        photos: [{ photo_id: 7, ok: false, error: "This photo has already been reviewed." }],
        text_edits: [{ id: 4, ok: true }],
      },
      emails: [{ business_id: 13, sent: true }, { business_id: 15, sent: false, error: "The email could not be sent. The decisions are saved." }],
    };
    expect(readReviewBatchOutcome(data)).toEqual({
      listings: [{ key: 13, ok: true, error: null }],
      photos: [{ photo_id: 7, ok: false, error: "This photo has already been reviewed." }],
      text_edits: [{ key: 4, ok: true, error: null }],
      emails: [
        { business_id: 13, sent: true, error: null },
        { business_id: 15, sent: false, error: "The email could not be sent. The decisions are saved." },
      ],
    });
  });
});
