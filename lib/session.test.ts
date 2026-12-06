import { describe, expect, it } from "vitest";
import { sessionFromAuthResponse } from "./session";

const login = {
  access_token: "at",
  refresh_token: "rt",
  expires_at: 1_800_000_000,
  user: { id: "u1", email: "owner@example.com", accountType: "admin", ownsBusiness: true },
  user_id: "u1",
  email: "owner@example.com",
  accountType: "admin",
};

describe("sessionFromAuthResponse", () => {
  it("keeps whether the person owns a business", () => {
    expect(sessionFromAuthResponse(login)).toMatchObject({ accountType: "admin", ownsBusiness: true });
  });

  it("prefers the API's fresh value over one carried from the old session", () => {
    const refreshed = { ...login, ownsBusiness: false };
    expect(sessionFromAuthResponse(refreshed)?.ownsBusiness).toBe(true);
  });

  it("leaves it out for responses from an API that doesn't send it", () => {
    const { user, ...flat } = login;
    expect(sessionFromAuthResponse({ ...flat, user: { id: user.id, email: user.email, accountType: user.accountType } })).not.toHaveProperty("ownsBusiness");
  });
});
