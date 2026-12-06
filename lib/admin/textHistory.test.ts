import { describe, expect, it } from "vitest";
import { historyLabel, historyOf, ownersVersion, readAdminTextEdits, shortDate, waitingEdit, type AdminTextEdit } from "./textHistory";

const NOW = new Date("2026-12-07T12:00:00Z");
const row = (overrides: Partial<AdminTextEdit>): AdminTextEdit => ({
  id: 1,
  source: "owner",
  field: "description",
  kind: "change",
  status: "published",
  owner_value: "Owner words.",
  published_value: "Owner words.",
  review_note: null,
  submitted_at: "2026-12-04T18:00:00Z",
  reviewed_at: "2026-12-05T18:00:00Z",
  ...overrides,
});

describe("historyLabel", () => {
  it("says who published what, never a name", () => {
    expect(historyLabel(row({ source: "admin", owner_value: null, reviewed_at: "2026-12-06T18:00:00Z" }), NOW)).toBe("Published by admin · Dec 6");
    expect(historyLabel(row({ published_value: "Polished words." }), NOW)).toBe("Owner's edit, published (polished) · Dec 5");
    expect(historyLabel(row({}), NOW)).toBe("Owner's edit, published · Dec 5");
    expect(historyLabel(row({ status: "dismissed", reviewed_at: "2026-12-04T18:00:00Z", published_value: null }), NOW)).toBe("Owner's edit, not published · Dec 4");
    expect(historyLabel(row({ status: "withdrawn" }), NOW)).toBe("Owner's edit, withdrawn by the owner · Dec 5");
    expect(historyLabel(row({ status: "in_review", reviewed_at: null }), NOW)).toBe("Owner's edit, waiting for review · Dec 4");
  });

  it("adds the year for older dates", () => {
    expect(shortDate("2025-06-01T18:00:00Z", NOW)).toBe("Jun 1, 2025");
  });
});

describe("a field's history", () => {
  const edits = readAdminTextEdits([
    { id: 3, source: "admin", field: "description", kind: "change", status: "published", owner_value: null, published_value: "Admin." },
    { id: 2, source: "owner", field: "description", kind: "change", status: "in_review", owner_value: "Owner's latest." },
    { id: 1, source: "owner", field: "description", kind: "change", status: "dismissed", owner_value: "Owner's first." },
    { id: 4, source: "owner", field: "about_owner", kind: "new", status: "published", owner_value: "Hi." },
    { id: 5, field: "phone", status: "published" },
  ]);

  it("is newest first and per field", () => {
    expect(historyOf(edits, "description").map((edit) => edit.id)).toEqual([3, 2, 1]);
    expect(historyOf(edits, "name")).toEqual([]);
  });

  it("finds the edit waiting and the owner's latest words", () => {
    expect(waitingEdit(edits, "description")?.id).toBe(2);
    expect(waitingEdit(edits, "about_owner")).toBeNull();
    expect(ownersVersion(edits, "description")).toBe("Owner's latest.");
  });
});
