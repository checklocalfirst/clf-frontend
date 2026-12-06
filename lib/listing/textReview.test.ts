import { describe, expect, it } from "vitest";
import { draftText, planTextSave, readOwnerTextEdits, type OwnerTextEdit } from "./textReview";

const inReview: OwnerTextEdit = { id: 7, field: "description", status: "in_review", value: "New words.", submitted_at: "2026-12-05T10:00:00Z", note: null };
const dismissed: OwnerTextEdit = { ...inReview, id: 8, status: "dismissed", note: "Please keep it about the shop." };

describe("readOwnerTextEdits", () => {
  it("keeps well-formed edits of reviewed fields", () => {
    expect(
      readOwnerTextEdits({
        description: { id: 7, field: "description", status: "in_review", kind: "change", value: "New words.", submitted_at: "2026-12-05T10:00:00Z", reviewed_at: null, note: null },
        about_owner: { id: 8, status: "dismissed", value: "Hi", note: "Too short." },
        phone: { id: 9, status: "in_review", value: "x" },
        name: { id: 10, status: "published", value: "x" },
      })
    ).toEqual({
      description: inReview,
      about_owner: { id: 8, field: "about_owner", status: "dismissed", value: "Hi", submitted_at: "", note: "Too short." },
    });
    expect(readOwnerTextEdits(undefined)).toEqual({});
  });
});

describe("draftText", () => {
  it("starts from the edit in review, else the live text", () => {
    expect(draftText("Live.", inReview)).toBe("New words.");
    expect(draftText("Live.", dismissed)).toBe("Live.");
    expect(draftText(null, undefined)).toBe("");
  });
});

describe("planTextSave", () => {
  it("withdraws the open edit when the owner types the live text back", () => {
    expect(planTextSave(" Live  words. ", "Live words.", inReview)).toEqual({ send: false, withdraw: 7 });
  });

  it("sends anything else", () => {
    expect(planTextSave("Other words.", "Live words.", inReview)).toEqual({ send: true, withdraw: null });
    expect(planTextSave("Live words.", "Live words.", dismissed)).toEqual({ send: true, withdraw: null });
    expect(planTextSave("Live words.", "Live words.", undefined)).toEqual({ send: true, withdraw: null });
    // Clearing the field applies at once (the API withdraws the edit itself).
    expect(planTextSave("", "Live words.", inReview)).toEqual({ send: true, withdraw: null });
  });
});
