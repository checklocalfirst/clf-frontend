import { expect, it } from "vitest";
import { liveSearchIdeas, SEARCH_IDEAS } from "./ideas";

it("leaves out ideas whose business isn't live", () => {
  expect(liveSearchIdeas(["equality-automotive", "some-other-shop"])).toEqual(["Oil change", "Brake repair"]);
});

it("keeps them all when the API can't say what's live", () => {
  expect(liveSearchIdeas([])).toHaveLength(SEARCH_IDEAS.length);
});
