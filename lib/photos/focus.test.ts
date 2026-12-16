import { describe, expect, it } from "vitest";
import { dragFocalPoint, focalColumns, focalPointOf, focusStyle, panRange } from "./focus";

describe("photo framing", () => {
  it("reads the API's columns, treating missing or half-set values as the middle", () => {
    expect(focalPointOf({ focal_x: 20, focal_y: 80 })).toEqual({ x: 20, y: 80, zoom: 1 });
    expect(focalPointOf({ focal_x: 20, focal_y: 80, focal_zoom: 150 })).toEqual({ x: 20, y: 80, zoom: 1.5 });
    expect(focalPointOf({ focal_x: 20, focal_y: null })).toBeNull();
    expect(focalPointOf({})).toBeNull();
    expect(focalPointOf(null)).toBeNull();
  });

  it("styles a photo only when it's moved or zoomed, zooming around its focal point", () => {
    expect(focusStyle({ focal_x: 20, focal_y: 80 })).toEqual({ objectPosition: "20% 80%" });
    expect(focusStyle({ focal_x: 20, focal_y: 80, focal_zoom: 200 })).toEqual({ objectPosition: "20% 80%", transform: "scale(2)", transformOrigin: "20% 80%" });
    expect(focusStyle({ focal_x: 50, focal_y: 50 })).toBeUndefined();
    expect(focusStyle(undefined)).toBeUndefined();
  });

  it("sends whole numbers, and the middle unzoomed as nulls", () => {
    expect(focalColumns({ x: 12.6, y: 99.9 })).toEqual({ focal_x: 13, focal_y: 100, focal_zoom: null });
    expect(focalColumns({ x: 50.2, y: 49.8, zoom: 1 })).toEqual({ focal_x: null, focal_y: null, focal_zoom: null });
    expect(focalColumns({ x: 50, y: 50, zoom: 1.756 })).toEqual({ focal_x: 50, focal_y: 50, focal_zoom: 176 });
    expect(focalColumns(null)).toEqual({ focal_x: null, focal_y: null, focal_zoom: null });
  });

  it("works out how far the photo can move: its overflow, plus the zoom", () => {
    // A 2:1 landscape in a 100px square is scaled to 200x100: 100px to spare across.
    expect(panRange({ width: 2000, height: 1000 }, { width: 100, height: 100 })).toEqual({ x: 100, y: 0 });
    // A square photo in a square frame can only move once zoomed.
    expect(panRange({ width: 800, height: 800 }, { width: 100, height: 100 })).toEqual({ x: 0, y: 0 });
    expect(panRange({ width: 800, height: 800 }, { width: 100, height: 100 }, 2)).toEqual({ x: 100, y: 100 });
    expect(panRange({ width: 0, height: 0 }, { width: 100, height: 100 })).toEqual({ x: 0, y: 0 });
  });

  it("moves the focal point against the drag, within 0-100, only along sides that can move", () => {
    const range = { x: 100, y: 0 };
    expect(dragFocalPoint({ x: 50, y: 50, zoom: 1 }, { dx: 25, dy: 40 }, range)).toEqual({ x: 25, y: 50, zoom: 1 });
    expect(dragFocalPoint({ x: 50, y: 50 }, { dx: -500, dy: 0 }, range)).toEqual({ x: 100, y: 50 });
  });
});
