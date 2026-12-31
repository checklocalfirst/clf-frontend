// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { countVisit } from "./siteVisits";

const mocks = vi.hoisted(() => ({ apiFetch: vi.fn(async () => undefined), type: undefined as string | undefined }));
vi.mock("./api", () => ({ apiFetch: mocks.apiFetch }));
vi.mock("./session", () => ({ readSession: () => (mocks.type ? { accountType: mocks.type } : null) }));

const MINUTE = 60_000;
const START = Date.parse("2026-12-30T12:00:00Z");

beforeEach(() => {
  localStorage.clear();
  mocks.apiFetch.mockClear();
  mocks.type = undefined;
});

it("counts someone once while they look around, and again when they come back later", () => {
  countVisit(START);
  countVisit(START + 20 * MINUTE);
  countVisit(START + 40 * MINUTE);
  expect(mocks.apiFetch).toHaveBeenCalledTimes(1);
  countVisit(START + 71 * MINUTE);
  expect(mocks.apiFetch).toHaveBeenCalledTimes(2);
});

it.each(["admin", "team"])("doesn't count a signed-in %s account", (type) => {
  mocks.type = type;
  countVisit(START);
  expect(mocks.apiFetch).not.toHaveBeenCalled();
});

it("counts owners and shoppers who are signed in", () => {
  mocks.type = "business";
  countVisit(START);
  expect(mocks.apiFetch).toHaveBeenCalledWith("/visits", { method: "POST" });
});
