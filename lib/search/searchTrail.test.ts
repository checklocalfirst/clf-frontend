// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { noteSearch, searchBehind } from "./searchTrail";

const mocks = vi.hoisted(() => ({ apiFetch: vi.fn<(path: string, options: { body: string }) => Promise<void>>(async () => undefined), type: undefined as string | undefined }));
vi.mock("../api", () => ({ apiFetch: mocks.apiFetch }));
vi.mock("../session", () => ({ readSession: () => (mocks.type ? { accountType: mocks.type } : null) }));

const MINUTE = 60_000;
const START = Date.parse("2027-01-02T12:00:00Z");
const lamp = { query: "lamp", hadLocation: false, total: 21, shown: [{ id: 7, slug: "the-nest" }] };
const sent = () => mocks.apiFetch.mock.calls.map(([, options]) => JSON.parse(options.body));

beforeEach(() => {
  sessionStorage.clear();
  mocks.apiFetch.mockClear();
  mocks.type = undefined;
});

it("sends a search once, and ties the listings it showed to it", () => {
  noteSearch(lamp, START);
  const [search] = sent();
  expect(search).toEqual({ id: expect.any(String), query: "lamp", had_location: false, results: 21, business_ids: [7] });
  expect(searchBehind("the-nest", START + MINUTE)).toBe(search.id);
  expect(searchBehind("sierra-water", START + MINUTE)).toBeUndefined();
});

it("treats the next page and coming back as the same search", () => {
  noteSearch(lamp, START);
  noteSearch({ ...lamp, query: "Lamp ", shown: [{ id: 9, slug: "sierra-water" }] }, START + MINUTE);
  expect(sent()).toHaveLength(1);
  expect(searchBehind("the-nest", START + MINUTE)).toBe(searchBehind("sierra-water", START + MINUTE));
});

it("gives a listing to the latest search that showed it", () => {
  noteSearch(lamp, START);
  noteSearch({ ...lamp, query: "vintage" }, START + MINUTE);
  expect(searchBehind("the-nest", START + MINUTE)).toBe(sent()[1].id);
});

it("doesn't give a listing to an earlier search when the latest one didn't show it", () => {
  noteSearch(lamp, START);
  noteSearch({ query: "pizza", hadLocation: false, total: 0, shown: [] }, START + MINUTE);
  expect(searchBehind("the-nest", START + MINUTE)).toBeUndefined();
  noteSearch(lamp, START + 2 * MINUTE);
  expect(searchBehind("the-nest", START + 2 * MINUTE)).toBe(sent()[0].id);
});

it("lets go of a search after half an hour", () => {
  noteSearch(lamp, START);
  expect(searchBehind("the-nest", START + 31 * MINUTE)).toBeUndefined();
});

it.each(["admin", "team"])("doesn't count a signed-in %s account", (type) => {
  mocks.type = type;
  noteSearch(lamp, START);
  expect(mocks.apiFetch).not.toHaveBeenCalled();
  expect(searchBehind("the-nest", START)).toBeUndefined();
});
