import { describe, expect, it } from "vitest";
import { isRoundBadge } from "./logoShape";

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
