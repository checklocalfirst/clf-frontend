// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import SidebarNav from "./SidebarNav";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard/billing" }));

const LINKS = [
  { label: "Overview", href: "/dashboard" },
  { label: "Your listing", href: "/dashboard/listing" },
  { label: "Billing", href: "/dashboard/billing" },
];

/** jsdom has no layout: give the row a phone's width and links wider than it. */
function phoneLayout(nav: { scrollLeft: number }) {
  const sizes = vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(800);
  const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(358);
  const left = vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockReturnValue(300);
  const linkWidth = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);
  const scrollLeft = vi.spyOn(HTMLElement.prototype, "scrollLeft", "get").mockImplementation(() => nav.scrollLeft);
  const scrollTo = vi.fn((options: ScrollToOptions) => {
    nav.scrollLeft = Math.min(options.left ?? 0, 800 - 358);
  });
  HTMLElement.prototype.scrollTo = scrollTo as unknown as HTMLElement["scrollTo"];
  return { scrollTo, restore: () => [sizes, width, left, linkWidth, scrollLeft].forEach((spy) => spy.mockRestore()) };
}

afterEach(cleanup);

describe("SidebarNav", () => {
  it("marks the current page's link", () => {
    render(<SidebarNav links={LINKS} />);
    expect(screen.getByRole("link", { name: "Billing" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Overview" }).getAttribute("aria-current")).toBeNull();
  });

  it("keeps a badge's screen-reader text inside the scrolling row (a positioned nav)", () => {
    const { container } = render(<SidebarNav links={[{ label: "Reviews", href: "/admin/reviews", badge: 3, badgeLabel: "waiting" }]} />);
    expect(container.querySelector("nav")!.classList.contains("relative")).toBe(true);
    expect(screen.getByRole("link").textContent).toBe("Reviews3 waiting");
  });

  it("on a phone, scrolls the current link into view and fades the edges that hide more links", () => {
    const nav = { scrollLeft: 0 };
    const { scrollTo, restore } = phoneLayout(nav);
    try {
      const { container } = render(<SidebarNav links={LINKS} />);
      // Centred: 300 - (358 - 100) / 2.
      expect(scrollTo).toHaveBeenCalledWith({ left: 171 });
      const fades = () => [...container.querySelectorAll("[aria-hidden]")].map((el) => (el.className.includes("left-0") ? "left" : "right"));
      expect(fades()).toEqual(["left", "right"]);

      nav.scrollLeft = 442; // the far end: 800 - 358
      fireEvent.scroll(container.querySelector("nav")!);
      expect(fades()).toEqual(["left"]);
    } finally {
      restore();
    }
  });
});
