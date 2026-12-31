import { describe, expect, it } from "vitest";
import { cardsOfType, readReviewBatchOutcome, readReviewQueue, reviewsHref, withoutReviewed, type ReviewQueue } from "./reviews";

const queue: ReviewQueue = readReviewQueue({
  cards: [
    {
      business: { id: 12, name: "Juniper Lane", slug: "juniper", status: "approved" },
      listing: null,
      photos: [{ id: 41, business: { id: 12, name: "Juniper Lane", slug: "juniper" }, preview_url: null, caption: null, uploaded_at: "2026-12-04T09:00:00Z" }],
      text_edits: [{ id: 100, field: "about_owner", kind: "new", live_value: null, owner_value: "Hi", submitted_at: "2026-12-01T09:00:00Z", admin_changed_live_at: null }],
      waiting_since: "2026-12-01T09:00:00Z",
    },
    {
      business: { id: 20, name: "Comstock Clay", slug: "comstock", status: "pending" },
      listing: { submitted_at: "2026-12-03T09:00:00Z", billing_status: "active", completeness: null },
      photos: [],
      text_edits: [{ id: 101, field: "phone", owner_value: "x" }],
      waiting_since: "2026-12-03T09:00:00Z",
    },
    { business: null },
  ],
  counts: { all: 3, listings: 1, photos: 1, text: 1 },
});

describe("readReviewQueue", () => {
  it("keeps well-formed cards and drops fields that aren't reviewed", () => {
    expect(queue.cards.map((card) => card.business.id)).toEqual([12, 20]);
    expect(queue.cards[1].text_edits).toEqual([]);
    expect(queue.counts).toEqual({ all: 3, listings: 1, photos: 1, text: 1 });
    expect(readReviewQueue(null)).toEqual({ cards: [], counts: { all: 0, listings: 0, photos: 0, text: 0 }, can_rewrite: false });
  });
});

describe("readReviewQueue: photos", () => {
  it("keeps the spot the owner asked for, the business's tier and the full-size link", () => {
    const [photo] = readReviewQueue({
      cards: [
        {
          business: { id: 14, name: "High Desert Movement", slug: "hdm", status: "approved" },
          photos: [
            {
              id: 60,
              business: { id: 14, name: "High Desert Movement", slug: "hdm", business_tier: "premium" },
              preview_url: "https://signed.test/60_thumb.jpg",
              full_url: "https://signed.test/60.jpg",
              caption: null,
              uploaded_at: "2026-12-05T09:00:00Z",
              placement: "timeline",
              timeline_slot: 2,
            },
          ],
        },
      ],
    }).cards[0].photos;
    expect(photo).toMatchObject({
      business: { id: 14, business_tier: "premium" },
      full_url: "https://signed.test/60.jpg",
      placement: "timeline",
      timeline_slot: 2,
    });
    // An older API, or a value it doesn't know: no request, so the gallery is pre-selected.
    expect(queue.cards[0].photos[0]).toMatchObject({ placement: null, timeline_slot: null, full_url: null });
  });
});

describe("cardsOfType", () => {
  it("keeps the cards with that kind, showing only it", () => {
    expect(cardsOfType(queue.cards, "listings").map((card) => [card.business.id, card.photos.length, card.text_edits.length])).toEqual([[20, 0, 0]]);
    expect(cardsOfType(queue.cards, "text").map((card) => [card.business.id, card.listing, card.photos.length])).toEqual([[12, null, 0]]);
    expect(cardsOfType(queue.cards, "all")).toHaveLength(2);
  });
});

describe("withoutReviewed", () => {
  it("drops saved items and empty cards, and brings the counts down", () => {
    const next = withoutReviewed(queue, { listings: new Set([20]), photos: new Set(), text_edits: new Set([100]) });
    expect(next.cards.map((card) => [card.business.id, card.photos.length, card.text_edits.length])).toEqual([[12, 1, 0]]);
    expect(next.counts).toEqual({ all: 1, listings: 0, photos: 1, text: 0 });
  });
});

describe("readReviewBatchOutcome", () => {
  it("reads results per kind and the emails", () => {
    expect(
      readReviewBatchOutcome({
        results: { listings: [{ business_id: 20, ok: true }], photos: [{ photo_id: 41, ok: false, error: "Gone" }], text_edits: [{ id: 100, ok: false, code: "TEXT_EDIT_CHANGED" }] },
        emails: [{ business_id: 20, sent: true }],
      })
    ).toEqual({
      listings: [{ key: 20, ok: true, error: null, code: null }],
      photos: [{ photo_id: 41, ok: false, error: "Gone", code: null }],
      text_edits: [{ key: 100, ok: false, error: "This decision wasn't saved. Try again.", code: "TEXT_EDIT_CHANGED" }],
      emails: [{ business_id: 20, sent: true, error: null }],
    });
  });
});

describe("reviewsHref", () => {
  it("sets the type and keeps the other parameters", () => {
    expect(reviewsHref("photos", { status: "pending", type: "x" })).toBe("/admin/team/listings?tab=approve&type=photos&status=pending");
  });
});
