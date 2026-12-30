import { describe, expect, it } from "vitest";
import { centerOfLogo, isRoundBadge, logoColumns, logoStyle } from "./logoShape";

const SIZE = 40;
function pixels(solidAt: (dx: number, dy: number) => boolean) {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      data[(y * SIZE + x) * 4 + 3] = solidAt((x + 0.5) / (SIZE / 2) - 1, (y + 0.5) / (SIZE / 2) - 1) ? 255 : 0;
  return data;
}

describe("isRoundBadge", () => {
  it("is true for a solid circle or oval that fills the picture", () => {
    expect(isRoundBadge(pixels((x, y) => x * x + y * y <= 1), SIZE, SIZE)).toBe(true);
  });
  it("is false for a picture with a solid background", () => {
    expect(isRoundBadge(pixels(() => true), SIZE, SIZE)).toBe(false);
  });
  it("is false for lettering or a thin ring on a see-through background", () => {
    expect(isRoundBadge(pixels((_, y) => Math.abs(y) < 0.2), SIZE, SIZE)).toBe(false);
    expect(isRoundBadge(pixels((x, y) => { const r = x * x + y * y; return r <= 1 && r > 0.8; }), SIZE, SIZE)).toBe(false);
  });
});

describe("centerOfLogo", () => {
  const N = 100;
  /** A white (or see-through) square with black, or another color, from (x0, y0) to (x1, y1). */
  function drawn(shape: (x: number, y: number) => boolean, background: [number, number, number, number] = [255, 255, 255, 255]) {
    const data = new Uint8ClampedArray(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) data.set(shape(x, y) ? [0, 0, 0, 255] : background, (y * N + x) * 4);
    return data;
  }
  // Lettering: a plus shape, so the corners of its box are empty, 70 wide and 30 tall, near the top.
  const lettering = (x: number, y: number) => (x >= 10 && x < 80 && y >= 30 && y < 40) || (x >= 40 && x < 50 && y >= 20 && y < 50);

  it("finds the middle of lettering with blank space below it, and enlarges it to fit the circle", () => {
    const point = centerOfLogo(drawn(lettering), N);
    expect(point).toMatchObject({ x: 45, y: 35 });
    expect(point!.zoom).toBeGreaterThan(1.3);
    expect(point!.zoom).toBeLessThan(1.6);
  });
  it("does the same on a see-through background", () => {
    expect(centerOfLogo(drawn(lettering, [0, 0, 0, 0]), N)).toMatchObject({ x: 45, y: 35 });
  });
  it("leaves a centered logo, a colored background and a blank picture alone", () => {
    expect(centerOfLogo(drawn((x, y) => Math.hypot(x - 49.5, y - 49.5) < 50), N)).toBeNull();
    expect(centerOfLogo(drawn(lettering, [200, 30, 30, 255]), N)).toBeNull();
    expect(centerOfLogo(drawn(() => false), N)).toBeNull();
  });
});

describe("placing a logo", () => {
  it("moves the chosen point to the middle, further when enlarged", () => {
    expect(logoStyle({ x: 50, y: 30, zoom: 2 })).toEqual({ transform: "translate(0%, 40%) scale(2)" });
    expect(logoStyle({ x: 50, y: 50, zoom: 1 })).toBeUndefined();
  });
  it("saves the plain middle as a choice, and nothing as 'center it for me'", () => {
    expect(logoColumns({ x: 50, y: 50, zoom: 1 })).toEqual({ focal_x: 50, focal_y: 50, focal_zoom: null });
    expect(logoColumns({ x: 48.4, y: 36.2, zoom: 1.4 })).toEqual({ focal_x: 48, focal_y: 36, focal_zoom: 140 });
    expect(logoColumns(null)).toEqual({ focal_x: null, focal_y: null, focal_zoom: null });
  });
});
