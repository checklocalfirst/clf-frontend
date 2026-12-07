import { describe, expect, it } from "vitest";
import { coverFactor, squareCoverSizes } from "./coverSizes";

describe("square cover tiles", () => {
  it("asks for 1.5 times the tile's width for a 3:2 photo, and no more for portrait or square", () => {
    expect(coverFactor(2400, 1600)).toBe(1.5);
    expect(coverFactor(1600, 2400)).toBe(1);
    expect(coverFactor(1000, 1000)).toBe(1);
  });

  it("assumes 3:2 when the size isn't known, and caps panoramas at twice the width", () => {
    expect(coverFactor(null, null)).toBe(1.5);
    expect(coverFactor(4000, 1000)).toBe(2);
  });

  it("writes sizes for both layouts", () => {
    const tile = { desktop: "380px", mobile: "220px" };
    expect(squareCoverSizes(tile, { width: 2400, height: 1600 })).toBe(
      "(min-width: 768px) calc(380px * 1.5), calc(220px * 1.5)"
    );
    expect(squareCoverSizes(tile, { width: 800, height: 1200 })).toBe("(min-width: 768px) 380px, 220px");
  });
});
