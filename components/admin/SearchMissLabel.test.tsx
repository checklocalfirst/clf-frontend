// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import SearchMissLabel from "./SearchMissLabel";

afterEach(cleanup);

describe("SearchMissLabel", () => {
  it("shows a long term in full, in a box that wraps anywhere", () => {
    const term = "a".repeat(100);
    render(<SearchMissLabel query={term} category_slug={null} />);
    const label = screen.getByText(`“${term}”`);
    expect(label.className).toContain("[overflow-wrap:anywhere]");
    expect(label.className).toContain("max-w-");
  });

  it("describes a browse with no search text by its filters", () => {
    render(<SearchMissLabel query={null} category_slug="bakeries" had_location />);
    expect(screen.getByText("Category: bakeries · near me")).toBeTruthy();
  });
});
