/**
 * The real response shape, through the real fetcher. The fixtures are what the API
 * returned on clf-dev (signed photo URLs replaced), so this catches the website and the
 * API disagreeing about the envelope or the fields, which mocks on each side can't.
 * Refresh them from a running API when the response changes:
 * - reviews.fixture.json: GET /admin/reviews.
 * - reviews-batch.fixture.json: a batch that went through (results and emails).
 * - reviews-batch-refused.fixture.json: a batch refused item by item, one of each kind
 *   of refusal (it changed nothing and sent no email).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import refusedFixture from "./reviews-batch-refused.fixture.json";
import batchFixture from "./reviews-batch.fixture.json";
import fixture from "./reviews.fixture.json";
import { changedElsewhere, getReviewQueue, submitReviewBatch } from "./reviews";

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
    // Sent back with an approval, so the API can refuse words changed since (LISTING_CHANGED).
    expect(listing.text_version).toMatch(/^[0-9a-f]{32}$/);
    const edit = queue.cards.flatMap((card) => card.text_edits)[0];
    expect(edit.owner_value).not.toBe("");
    expect(edit.submitted_at).toMatch(/^\d{4}-/);
    const photo = queue.cards.flatMap((card) => card.photos)[0];
    expect(photo.business.id).toBeGreaterThan(0);
    expect(photo.uploaded_at).toMatch(/^\d{4}-/);
  });
});

describe("POST /admin/reviews, as the API sends it", () => {
  it("reads per-kind results and the emails", async () => {
    // reviews-batch.fixture.json: a real batch from the live check (a listing sent back,
    // one edit published, one dismissed).
    serve(batchFixture);

    const outcome = await submitReviewBatch("admin-token", { listings: [], photos: [], text_edits: [] });

    expect(outcome).toEqual({
      listings: batchFixture.data.results.listings.map((r) => ({ key: r.business_id, ok: r.ok, error: null, code: null })),
      photos: [],
      text_edits: batchFixture.data.results.text_edits.map((r) => ({ key: r.id, ok: r.ok, error: null, code: null })),
      emails: batchFixture.data.emails.map((e) => ({ business_id: e.business_id, sent: e.sent, error: null })),
    });
    expect(outcome.text_edits.length).toBeGreaterThan(0);
  });

  it("reads each refusal's message and code, and knows which ones a reload answers", async () => {
    serve(refusedFixture);

    const outcome = await submitReviewBatch("admin-token", { listings: [], photos: [], text_edits: [] });

    const results = [...outcome.listings, ...outcome.photos, ...outcome.text_edits];
    expect(results.every((result) => !result.ok && result.error && result.code)).toBe(true);
    expect(results.map((result) => [result.code, changedElsewhere(result.code)])).toEqual([
      ["LISTING_CHANGED", true],
      ["NOT_FOUND", true],
      // Two approvals for one spot: the reviewer has to choose another spot, not reload.
      ["PHOTO_SPOT_CHOSEN_TWICE", false],
      ["PHOTO_SPOT_CHOSEN_TWICE", false],
      ["PHOTO_ALREADY_REVIEWED", true],
      ["NOT_FOUND", true],
      ["TEXT_EDIT_CHANGED", true],
      ["NOT_FOUND", true],
    ]);
    expect(outcome.emails).toEqual([]);
  });
});
