import { describe, expect, it } from "vitest";
import { moveBefore, nudge, sameOrder } from "./reorder";

describe("gallery order", () => {
  it("moves a photo before another, in either direction", () => {
    expect(moveBefore([1, 2, 3, 4], 4, 1)).toEqual([1, 4, 2, 3]);
    expect(moveBefore([1, 2, 3, 4], 1, 3)).toEqual([2, 3, 1, 4]);
    expect(moveBefore([1, 2, 3, 4], 2, 4)).toEqual([1, 3, 4, 2]);
  });

  it("dropping a photo just before or after itself changes nothing", () => {
    expect(moveBefore([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
    expect(moveBefore([1, 2, 3], 2, 2)).toEqual([1, 2, 3]);
  });

  it("inserts a photo dragged in from a spot", () => {
    expect(moveBefore([1, 2], 9, 1)).toEqual([1, 9, 2]);
    expect(moveBefore([], 9, 0)).toEqual([9]);
  });

  it("nudges one place, and stops at the ends", () => {
    expect(nudge([1, 2, 3], 2, -1)).toEqual([2, 1, 3]);
    expect(nudge([1, 2, 3], 3, 1)).toEqual([1, 2, 3]);
    expect(nudge([1, 2, 3], 1, -1)).toEqual([1, 2, 3]);
  });

  it("compares orders", () => {
    expect(sameOrder([1, 2], [1, 2])).toBe(true);
    expect(sameOrder([1, 2], [2, 1])).toBe(false);
  });
});
