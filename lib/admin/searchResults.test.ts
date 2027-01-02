import { expect, it } from "vitest";
import { verdict } from "./searchResults";

const word = (acted: number, opened: number, ignored: number, empty: number) => ({ searches: acted + opened + ignored + empty, acted, opened, ignored, empty });

it("sorts a word by how its searches mostly ended", () => {
  expect(verdict(word(1, 1, 0, 0))).toBe("worked");
  expect(verdict(word(1, 2, 0, 0))).toBe("opened");
  expect(verdict(word(1, 1, 2, 0))).toBe("ignored");
  expect(verdict(word(0, 0, 0, 1))).toBe("empty");
});
