// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import OurInstagramCard from "./OurInstagramCard";

afterEach(cleanup);

it("adds up our stories and posts about a business", () => {
  render(<OurInstagramCard series={{ our_story: { "2026-12-29": 1, "2026-12-30": 2 }, our_post: { "2026-12-30": 1 }, page_view: { "2026-12-30": 40 } }} />);
  expect(screen.getAllByRole("listitem").map(({ textContent }) => textContent)).toEqual(["3 times on our stories", "1 post on our feed"]);
});

it("stays hidden when there's nothing to show", () => {
  const { container } = render(<OurInstagramCard series={{ page_view: { "2026-12-30": 40 } }} />);
  expect(container.textContent).toBe("");
});
