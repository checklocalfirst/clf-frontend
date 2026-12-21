// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readSession, sessionFromAuthResponse, writeSession } from "./session";

const login = {
  access_token: "at",
  refresh_token: "rt",
  expires_at: 1_800_000_000,
  user: { id: "u1", email: "owner@example.com", accountType: "admin", ownsBusiness: true },
  user_id: "u1",
  email: "owner@example.com",
  accountType: "admin",
};

/** An unsigned token with these claims, shaped like a Supabase access token. */
const jwt = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;

describe("sessionFromAuthResponse", () => {
  it("keeps whether the person owns a business", () => {
    expect(sessionFromAuthResponse(login)).toMatchObject({ accountType: "admin", ownsBusiness: true });
  });

  it("accepts team accounts (staff and interns)", () => {
    const team = { ...login, accountType: "team", user: { ...login.user, accountType: "team", ownsBusiness: false } };
    expect(sessionFromAuthResponse(team)).toMatchObject({ accountType: "team" });
  });

  it("prefers the API's fresh value over one carried from the old session", () => {
    const refreshed = { ...login, ownsBusiness: false };
    expect(sessionFromAuthResponse(refreshed)?.ownsBusiness).toBe(true);
  });

  it("leaves it out for responses from an API that doesn't send it", () => {
    const { user, ...flat } = login;
    expect(sessionFromAuthResponse({ ...flat, user: { id: user.id, email: user.email, accountType: user.accountType } })).not.toHaveProperty("ownsBusiness");
  });

  describe("when the token expires by this device's clock", () => {
    // The device clock reads 2 hours later than the server's.
    const deviceNow = 1_800_007_200;
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(deviceNow * 1000);
    });
    afterEach(() => vi.useRealTimers());

    it("is when it arrived plus expires_in", () => {
      expect(sessionFromAuthResponse({ ...login, expires_in: 3600 })).toMatchObject({
        receivedAt: deviceNow,
        localExpiresAt: deviceNow + 3600,
        expires_at: 1_800_000_000, // kept as the API sent it
      });
    });

    it("falls back to expires_at minus the token's issue time", () => {
      const session = sessionFromAuthResponse({ ...login, access_token: jwt({ iat: 1_799_996_400 }) });
      expect(session?.localExpiresAt).toBe(deviceNow + 3600);
    });

    it("is left out when the lifetime can't be known", () => {
      const session = sessionFromAuthResponse(login); // "at" isn't a JWT
      expect(session?.receivedAt).toBe(deviceNow);
      expect(session).not.toHaveProperty("localExpiresAt");
    });
  });
});

describe("readSession", () => {
  beforeEach(() => localStorage.clear());

  it("reads the stored timing back as it was saved", () => {
    const saved = { ...sessionFromAuthResponse({ ...login, expires_in: 3600 })!, receivedAt: 1_700_000_000, localExpiresAt: 1_700_003_600 };
    writeSession(saved);
    expect(readSession()).toMatchObject({ receivedAt: 1_700_000_000, localExpiresAt: 1_700_003_600 });
  });

  it("still reads a session saved before the timing existed", () => {
    writeSession({ user_id: "u1", email: "owner@example.com", accountType: "user", access_token: "at", expires_at: 1_800_000_000 });
    const session = readSession();
    expect(session).toMatchObject({ access_token: "at", expires_at: 1_800_000_000 });
    expect(session).not.toHaveProperty("receivedAt");
    expect(session).not.toHaveProperty("localExpiresAt");
  });
});
