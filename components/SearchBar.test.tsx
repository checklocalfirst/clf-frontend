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
    expect(push).toHaveBeenCalledWith("/search?q=yoga+mats");
  });

  it("keeps the location filter for the next search", () => {
    setWidth(true);
    render(<SearchBar nearby={{ lat: 39.514, lng: -119.804, miles: 5 }} />);
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "tea" } });
    fireEvent.submit(input.closest("form")!);
    expect(push).toHaveBeenCalledWith("/search?q=tea&lat=39.514&lng=-119.804&within=5");
  });

  it("asks for a location when someone types \"near me\", and searches anyway without one", async () => {
    setWidth(true);
    const getCurrentPosition = vi.fn<(ok: (at: object) => void, fail: (error: object) => void) => void>((ok) =>
      ok({ coords: { latitude: 39.51449, longitude: -119.80421 } })
    );
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
    render(<SearchBar />);
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "coffee near me" } });
    fireEvent.submit(input.closest("form")!);
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/search?q=coffee&lat=39.514&lng=-119.804"));

    getCurrentPosition.mockImplementation((_ok, fail) => fail({ code: 1, PERMISSION_DENIED: 1 }));
    fireEvent.submit(input.closest("form")!);
    await vi.waitFor(() => expect(push).toHaveBeenLastCalledWith("/search?q=coffee"));
    vi.unstubAllGlobals();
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
