import { describe, expect, it } from "vitest";
import { audienceKey, maskEmail, readSendResult } from "./outreach";

describe("maskEmail", () => {
  it("keeps the first letter and the domain", () => {
    expect(maskEmail("jordan@example.com")).toBe("j***@example.com");
  });

  it("hides anything that isn't an email entirely", () => {
    expect(maskEmail("not-an-email")).toBe("***");
  });
});

describe("audienceKey", () => {
  it("is the same for the same people in any order, and differs by kind", () => {
    const a = audienceKey({ kind: "finish_listing", business_ids: [3, 1, 2] });
    expect(a).toBe(audienceKey({ kind: "finish_listing", business_ids: [1, 2, 3] }));
    expect(a).not.toBe(audienceKey({ kind: "finish_listing", business_ids: [1, 2] }));
    expect(audienceKey({ kind: "sign_in_link", user_ids: ["u1"] })).not.toBe(
      audienceKey({ kind: "finish_signup", emails: ["u1"] })
    );
  });
});

describe("readSendResult", () => {
  it("reads counts", () => {
    expect(readSendResult({ sent: 3, skipped: 1, failed: 0 })).toEqual({
      sent: 3,
      skipped: 1,
      failed: 0,
      skips: [],
      failures: [],
    });
  });

  it("reads lists, keeping the reasons", () => {
    expect(readSendResult({ sent: 2, skipped: [{ id: 9, reason: "Sent this email 2 days ago" }], failed: [] })).toEqual({
      sent: 2,
      skipped: 1,
      failed: 0,
      skips: [{ id: 9, reason: "Sent this email 2 days ago" }],
      failures: [],
    });
  });
});
