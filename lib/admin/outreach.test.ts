import { describe, expect, it } from "vitest";
import { audienceKey, readSendResult } from "./outreach";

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

  it("keeps when a skipped person was last emailed, for the page to format", () => {
    const result = readSendResult({
      sent: 0,
      skipped: [{ id: 9, reason: "Emailed 2 days ago", last_sent_at: "2026-12-04T10:00:00Z" }],
      failed: [],
    });
    expect(result.skips).toEqual([{ id: 9, reason: "Emailed 2 days ago", lastSentAt: "2026-12-04T10:00:00Z" }]);
  });
});
