import { describe, expect, it } from "vitest";
import { MIN_PASSWORD, PASSWORD_MESSAGES, passwordProblem } from "./password";

describe("passwordProblem (the same rule as the API)", () => {
  it("needs 8 or more characters", () => {
    expect(passwordProblem("a".repeat(MIN_PASSWORD - 1))).toBe(PASSWORD_MESSAGES.tooShort);
    expect(passwordProblem("a".repeat(MIN_PASSWORD))).toBeNull();
  });

  it("allows at most 72 bytes, counting accented letters as two", () => {
    expect(passwordProblem("a".repeat(72))).toBeNull();
    expect(passwordProblem("a".repeat(73))).toBe(PASSWORD_MESSAGES.tooLong);
    expect(passwordProblem("é".repeat(36))).toBeNull(); // 72 bytes
    expect(passwordProblem("é".repeat(37))).toBe(PASSWORD_MESSAGES.tooLong); // 74 bytes, 37 characters
  });
});
