// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { FeedPost } from "@/lib/feed/types";
import LocalFeed from "./LocalFeed";

afterEach(cleanup);

const NOW = Date.parse("2026-12-22T20:00:00Z");
const post: FeedPost = {
  id: "post-1",
  author: { name: "The Nest", href: "/businesses/the-nest", place: "Midtown", categories: [] },
  caption: "Coat weather",
  photos: [{ url: "/a.webp", alt: "Coats" }],
  postedAt: "2026-12-22T19:00:00Z",
};

it("shows whose photo each one is in the grid", () => {
  render(<LocalFeed posts={[post]} now={NOW} />);
  fireEvent.click(screen.getByRole("button", { name: "Grid" }));
  expect(screen.queryByText("Coat weather")).toBeNull();
  expect(screen.getByText("The Nest")).toBeTruthy();
});
