import { describe, expect, it } from "vitest";
import { coverOverflow, dragFocalPoint, focalColumns, focalPointOf, objectPositionOf } from "./focus";

describe("photo focal point", () => {
  it("reads the API's columns, treating missing or half-set values as the middle", () => {
    expect(focalPointOf({ focal_x: 20, focal_y: 80 })).toEqual({ x: 20, y: 80 });
    expect(focalPointOf({ focal_x: 20, focal_y: null })).toBeNull();
    expect(focalPointOf({})).toBeNull();
    expect(focalPointOf(null)).toBeNull();
  });

  it("gives an object-position only when it isn't the middle", () => {
    expect(objectPositionOf({ focal_x: 20, focal_y: 80 })).toBe("20% 80%");
    expect(objectPositionOf({ focal_x: 50, focal_y: 50 })).toBeUndefined();
    expect(objectPositionOf(undefined)).toBeUndefined();
  });

  it("sends whole percents, and the middle as nulls", () => {
    expect(focalColumns({ x: 12.6, y: 99.9 })).toEqual({ focal_x: 13, focal_y: 100 });
    expect(focalColumns({ x: 50.2, y: 49.8 })).toEqual({ focal_x: null, focal_y: null });
    expect(focalColumns(null)).toEqual({ focal_x: null, focal_y: null });
  });

  it("works out how far a covering photo overflows its frame", () => {
    // A 2:1 landscape in a 100px square is scaled to 200x100: 100px to spare across.
    expect(coverOverflow({ width: 2000, height: 1000 }, { width: 100, height: 100 })).toEqual({ x: 100, y: 0 });
    expect(coverOverflow({ width: 0, height: 0 }, { width: 100, height: 100 })).toEqual({ x: 0, y: 0 });
  });

  it("moves the focal point against the drag, within 0-100, only along sides with room", () => {
    const overflow = { x: 100, y: 0 };
    expect(dragFocalPoint({ x: 50, y: 50 }, { dx: 25, dy: 40 }, overflow)).toEqual({ x: 25, y: 50 });
    expect(dragFocalPoint({ x: 50, y: 50 }, { dx: -500, dy: 0 }, overflow)).toEqual({ x: 100, y: 50 });
  });
});
