// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import SearchBar from "./SearchBar";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

// jsdom has no matchMedia: pretend to be a phone or a desktop.
function setWidth(wide: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: wide && query === "(min-width: 768px)",
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  cleanup();
  push.mockReset();
});

describe("SearchBar", () => {
  it("is labelled and searches for what was typed", () => {
    setWidth(true);
    render(<SearchBar />);
    const input = screen.getByRole("searchbox", { name: "Search businesses" });
    fireEvent.change(input, { target: { value: " yoga mats " } });
    fireEvent.submit(input.closest("form")!);
    expect(push).toHaveBeenCalledWith("/search?q=yoga%20mats");
  });

  it("follows the page's search on Back and Forward instead of keeping old words", () => {
    setWidth(true);
    const { rerender } = render(<SearchBar defaultValue="yoga" />);
    const typed = screen.getByRole("searchbox") as HTMLInputElement;
    fireEvent.change(typed, { target: { value: "yoga studio" } });

    // Back to /search?q=gifts: the page keeps this SearchBar and passes the new search.
    rerender(<SearchBar defaultValue="gifts" />);
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("gifts");
  });

  it("uses the short placeholder on phones and the long one from 768px", () => {
    setWidth(false);
    render(<SearchBar placeholder="Search businesses, food & more..." shortPlaceholder="Search businesses..." />);
    expect(screen.getByRole("searchbox").getAttribute("placeholder")).toBe("Search businesses...");
    cleanup();

    setWidth(true);
    render(<SearchBar placeholder="Search businesses, food & more..." shortPlaceholder="Search businesses..." />);
    expect(screen.getByRole("searchbox").getAttribute("placeholder")).toBe("Search businesses, food & more...");
  });
});
