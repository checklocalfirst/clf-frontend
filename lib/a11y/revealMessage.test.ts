// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { revealMessage } from "./revealMessage";

function message(): HTMLElement {
  const el = document.createElement("div");
  el.tabIndex = -1;
  el.scrollIntoView = vi.fn();
  document.body.append(el);
  return el;
}

const reducedMotion = (reduce: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query === "(prefers-reduced-motion: reduce)" }));

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("revealMessage", () => {
  it("focuses the message and scrolls it into view smoothly", () => {
    reducedMotion(false);
    const el = message();
    revealMessage(el);
    expect(document.activeElement).toBe(el);
    expect(el.scrollIntoView).toHaveBeenCalledWith({ block: "center", behavior: "smooth" });
  });

  it("jumps instead of animating when the person asked for reduced motion", () => {
    reducedMotion(true);
    const el = message();
    revealMessage(el, "nearest");
    expect(el.scrollIntoView).toHaveBeenCalledWith({ block: "nearest", behavior: "instant" });
  });

  it("does nothing without an element", () => {
    expect(() => revealMessage(null)).not.toThrow();
  });
});
