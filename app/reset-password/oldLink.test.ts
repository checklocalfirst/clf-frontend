import { describe, expect, it } from "vitest";
import { readOldEmailLink } from "./oldLink";

/** An unsigned token with this payload, shaped like a Supabase access token. */
const token = (payload: object) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.sig`;

describe("readOldEmailLink", () => {
  it("recognises a working old recovery link, and the email in it", () => {
    const hash = `#access_token=${token({ sub: "u1", email: "owner@example.com" })}&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery`;
    expect(readOldEmailLink(hash)).toEqual({ email: "owner@example.com" });
  });

  it("recognises an old link that had already expired", () => {
    expect(readOldEmailLink("#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid")).toEqual({ email: null });
  });

  it("copes with a token it can't read", () => {
    expect(readOldEmailLink("#access_token=not-a-jwt&type=recovery")).toEqual({ email: null });
    expect(readOldEmailLink(`#access_token=${token({ sub: "u1" })}`)).toEqual({ email: null });
  });

  it("ignores anything else", () => {
    expect(readOldEmailLink("")).toBeNull();
    expect(readOldEmailLink("#top")).toBeNull();
  });
});
