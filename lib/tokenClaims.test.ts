import { describe, expect, it } from "vitest";
import { readTokenClaims } from "./tokenClaims";

/** An unsigned token with this payload, shaped like a Supabase access token. */
const token = (payload: object) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.sig`;

describe("readTokenClaims", () => {
  it("reads the payload of a JWT", () => {
    expect(readTokenClaims(token({ sub: "u1", iat: 1_700_000_000, exp: 1_700_003_600 }))).toEqual({
      sub: "u1",
      iat: 1_700_000_000,
      exp: 1_700_003_600,
    });
  });

  it("decodes UTF-8 (names in user_metadata can have accents)", () => {
    expect(readTokenClaims(token({ user_metadata: { firstname: "Zoë" } }))?.user_metadata).toEqual({ firstname: "Zoë" });
  });

  it("returns null for anything that isn't a readable JWT", () => {
    expect(readTokenClaims("not-a-jwt")).toBeNull();
    expect(readTokenClaims("a.b")).toBeNull();
    expect(readTokenClaims("a.%%%.c")).toBeNull();
    expect(readTokenClaims(`a.${Buffer.from("[1,2]").toString("base64url")}.c`)).toBeNull();
  });
});
