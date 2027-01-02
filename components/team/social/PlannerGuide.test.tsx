// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { parseGuide } from "@/lib/team/guide";
import PlannerGuide from "./PlannerGuide";

vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
const mocks = vi.hoisted(() => ({ sections: null as unknown }));
vi.mock("@/lib/useApiResource", () => ({ useApiResource: () => ({ data: mocks.sections, loading: false, error: null, refetch: vi.fn() }) }));

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

describe("PlannerGuide", () => {
  it("lists the topics, shows each one, and has checklists to tick", () => {
    mocks.sections = parseGuide("## Shot lists\n- [ ] Hero shot\n\n| Spot | How |\n| --- | --- |\n| Owner | **Square** |\n## Hashtags\nUp to 5.");
    render(<PlannerGuide month="2026-12" />);

    expect(screen.getByRole("link", { name: "Guide" }).getAttribute("aria-current")).toBe("page");
    const topics = within(screen.getByRole("navigation", { name: "Guide topics" })).getAllByRole("link");
    expect(topics.map((link) => link.getAttribute("href"))).toEqual(["#shot-lists", "#hashtags"]);
    expect(within(screen.getByRole("region", { name: "Hashtags" })).getByText("Up to 5.")).toBeTruthy();
    expect(screen.getByRole("cell", { name: "Square" })).toBeTruthy();

    const check = screen.getByRole<HTMLInputElement>("checkbox", { name: "Hero shot" });
    fireEvent.click(check);
    expect(check.checked).toBe(true);
  });

  it("opens at the topic in the address once the guide has loaded", () => {
    const scrolled: string[] = [];
    Element.prototype.scrollIntoView = function () {
      scrolled.push(this.id);
    };
    window.location.hash = "#hashtags";
    mocks.sections = null;
    const { rerender } = render(<PlannerGuide month="2026-12" />);
    mocks.sections = parseGuide("## Shot lists\n## Hashtags");
    rerender(<PlannerGuide month="2026-12" />);
    expect(scrolled).toEqual(["hashtags"]);
  });
});
