import { describe, expect, it } from "vitest";
import { isFinished, nextStep, todoFor, type GapSection, type Lead } from "./searchGaps";

const lead = (extra: Partial<Lead>): Lead => ({ id: 1, kind: "invite", name: "Grassroots Books", reason: null, link: null, business_id: null, status: "todo", contacted_at: null, joined: null, ...extra });
const section = (...leads: Lead[]): GapSection => ({ category: { id: 1, name: "Books", slug: "books" }, times: 1, empty_visits: null, live_count: 0, live: [], words: [], leads });

describe("nextStep", () => {
  it("names the first business nobody has contacted, skipping ones that joined", () => {
    expect(nextStep(section(lead({ name: "A", joined: "live" }), lead({ name: "B", status: "contacted" }), lead({})))).toBe("Invite Grassroots Books");
    expect(nextStep(section(lead({ kind: "ask", name: "The Nest", joined: "live" })))).toBe("Ask The Nest, who's already with us");
    expect(nextStep(section(lead({ kind: "finish_signup", name: "Sugar Pie", joined: "signed_up" })))).toBe("Help Sugar Pie finish signing up");
  });

  it("says who we're waiting on, or that someone needs finding", () => {
    expect(nextStep(section(lead({ status: "contacted" })))).toBe("Waiting to hear back from Grassroots Books");
    expect(nextStep(section(lead({ status: "done" })))).toBe("Find a Books business to invite");
  });
});

it("keeps asking a live member until it's ticked", () => {
  expect(isFinished(lead({ kind: "ask", joined: "live" }))).toBe(false);
  expect(isFinished(lead({ kind: "ask", joined: "live", status: "done" }))).toBe(true);
});

it("keeps a to-do inside the API's limit", () => {
  expect(todoFor(lead({ reason: "Used books." }), "Books")).toBe("Invite Grassroots Books (Books). Used books.");
  expect(todoFor(lead({ reason: "x".repeat(300) }), "Books")).toHaveLength(300);
});
