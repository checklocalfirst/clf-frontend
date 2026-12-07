import { describe, expect, it } from "vitest";
import { readDeletedBusiness } from "./business-dashboard";

describe("readDeletedBusiness", () => {
  it("reads whether the owner's login went with the business", () => {
    expect(readDeletedBusiness({ account_deleted: false })).toEqual({ account_deleted: false });
    expect(readDeletedBusiness({ account_deleted: true })).toEqual({ account_deleted: true });
  });

  it("treats an answer that doesn't say (an older API) as deleted, so the owner is signed out", () => {
    expect(readDeletedBusiness(undefined)).toEqual({ account_deleted: true });
    expect(readDeletedBusiness({ success: true, message: "Business successfully deleted" })).toEqual({ account_deleted: true });
  });
});
