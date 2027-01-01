// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import NeighborsCarousel from "./NeighborsCarousel";

const businesses = Array.from({ length: 8 }, (_, i) => ({
  category: "Shop",
  name: `Shop ${i}`,
  place: "Reno, NV",
  photo: null,
  href: `/businesses/shop-${i}`,
}));

/** The row, with room to scroll in jsdom. */
function setUp() {
  const { container } = render(<NeighborsCarousel heading="Meet Your Neighbors" intro="Somebody new every time." businesses={businesses} />);
  const row = container.querySelector<HTMLElement>(".overflow-x-auto")!;
  Object.defineProperty(row, "scrollWidth", { value: 3000 });
  Object.defineProperty(row, "clientWidth", { value: 1000 });
  return row;
}

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

it("shows every business once", () => {
  setUp();
  for (const b of businesses) expect(screen.getAllByText(b.name)).toHaveLength(1);
});

it("moves by itself, waits while the pointer is on it, and starts over at the end", () => {
  const row = setUp();
  wait(300);
  expect(row.scrollLeft).toBe(10);

  fireEvent.mouseEnter(row);
  wait(300);
  expect(row.scrollLeft).toBe(10);
  fireEvent.mouseLeave(row);
  wait(300);
  expect(row.scrollLeft).toBe(20);

  row.scrollLeft = 2000;
  wait(30);
  expect(row.scrollLeft).toBe(0);
});

it("stays still for visitors who ask for less motion", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  const row = setUp();
  wait(300);
  expect(row.scrollLeft).toBe(0);
  vi.unstubAllGlobals();
});
