// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, ERROR_MESSAGES, apiFetch, parseApiError } from "./api";
import { readSession, subscribeToSession, writeSession, type Session } from "./session";

describe("parseApiError", () => {
  it("reads the current contract: fields keyed by field name", () => {
    const err = parseApiError(400, {
      success: false,
      error: "Please check the highlighted fields.",
      code: "VALIDATION_FAILED",
      fields: { phone: "Enter a 10-digit US phone number.", "hours.monday.open": "Pick an opening time." },
    });
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.code).toBe("VALIDATION_FAILED");
    expect(err.message).toBe("Please check the highlighted fields.");
    expect(err.fields).toEqual({
      phone: "Enter a 10-digit US phone number.",
      "hours.monday.open": "Pick an opening time.",
    });
    expect(err.formErrors).toEqual([]);
  });

  it("prefers fields over the legacy details.fieldErrors sent alongside it", () => {
    const err = parseApiError(400, {
      error: "Please check the highlighted fields.",
      fields: { phone: "Enter a 10-digit US phone number." },
      details: { fieldErrors: { phone: ["Phone must be 10 digits"] } },
    });
    expect(err.fields).toEqual({ phone: "Enter a 10-digit US phone number." });
  });

  it("falls back to details.fieldErrors (first message per field)", () => {
    const err = parseApiError(400, {
      error: "Validation failed",
      details: { fieldErrors: { email: ["Invalid email address", "Too long"], zip: ["Zip must be 5 digits"] } },
    });
    expect(err.fields).toEqual({ email: "Invalid email address", zip: "Zip must be 5 digits" });
    // "Validation failed" doesn't tell anyone what to do.
    expect(err.message).toBe(ERROR_MESSAGES.validation);
  });

  it("copes with the old shape: bare messages under body", () => {
    const err = parseApiError(400, {
      success: false,
      error: "Validation failed",
      details: { formErrors: [], fieldErrors: { body: ["Phone must be 10 digits", "Invalid email address"] } },
    });
    expect(err.fields).toEqual({});
    expect(err.formErrors).toEqual(["Phone must be 10 digits", "Invalid email address"]);
    expect(err.message).toBe(ERROR_MESSAGES.validationUnplaced);
  });

  it("copes with field errors nested under body, and dotted body. keys", () => {
    const nested = parseApiError(400, {
      details: { fieldErrors: { body: { phone: ["Phone must be 10 digits"], hours: { monday: ["Bad"] } } } },
    });
    expect(nested.fields).toEqual({ phone: "Phone must be 10 digits", "hours.monday": "Bad" });

    const dotted = parseApiError(400, { fields: { "body.phone": "Enter a 10-digit US phone number." } });
    expect(dotted.fields).toEqual({ phone: "Enter a 10-digit US phone number." });
  });

  it("keeps business error codes and messages", () => {
    const err = parseApiError(409, { success: false, error: "That email already has an account.", code: "EMAIL_TAKEN" });
    expect(err.code).toBe("EMAIL_TAKEN");
    expect(err.message).toBe("That email already has an account.");
    expect(err.hasFieldErrors).toBe(false);
  });

  it("explains rate limiting the same way whatever the body says", () => {
    const err = parseApiError(429, { error: "Too many requests" });
    expect(err.message).toBe(ERROR_MESSAGES.rateLimited);
    expect(err.code).toBe("RATE_LIMITED");
  });

  it("never returns an empty message", () => {
    expect(parseApiError(500, null).message).toBe(ERROR_MESSAGES.generic);
    expect(parseApiError(500, "<html>").message).toBe(ERROR_MESSAGES.generic);
    expect(parseApiError(500, { error: "  " }).message).toBe(ERROR_MESSAGES.generic);
  });
});

describe("ApiError.validation", () => {
  it("builds the same shape as an API validation error", () => {
    const err = ApiError.validation({ phone: "Enter a 10-digit US phone number." });
    expect(err.status).toBe(400);
    expect(err.code).toBe("VALIDATION_FAILED");
    expect(err.hasFieldErrors).toBe(true);
  });
});

/* ── apiFetch ─────────────────────────────────────────────────────────── */

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SESSION: Session = {
  user_id: "u1",
  email: "owner@example.com",
  accountType: "business",
  access_token: "old-token",
  refresh_token: "refresh-1",
  expires_at: 1_700_000_000,
};

describe("apiFetch", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function authHeader(call: number): string | null {
    const init = fetchMock.mock.calls[call][1];
    return new Headers(init?.headers).get("Authorization");
  }

  it("unwraps { success, data }", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { success: true, data: { id: 1 } }));
    await expect(apiFetch("/businesses/1")).resolves.toEqual({ id: 1 });
  });

  it("keeps pagination and extra top-level fields for list responses", async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, { success: true, data: [1], pagination: { page: 1 }, fallback: null })
    );
    await expect(apiFetch("/search")).resolves.toEqual({ data: [1], pagination: { page: 1 }, fallback: null });
  });

  it("throws a parsed ApiError on failure", async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, { error: "Validation failed", details: { fieldErrors: { body: ["Phone must be 10 digits"] } } })
    );
    const err = await apiFetch("/auth/signup/user", { method: "POST" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).formErrors).toEqual(["Phone must be 10 digits"]);
  });

  it("turns a network failure into an ApiError with a clear message", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const err = await apiFetch("/businesses").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(0);
    expect((err as ApiError).message).toBe(ERROR_MESSAGES.network);
  });

  it("does not set a JSON content type on FormData uploads", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { success: true, data: null }));
    await apiFetch("/photos", { method: "POST", body: new FormData(), token: "t" });
    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.has("Content-Type")).toBe(false);
    expect(headers.get("Authorization")).toBe("Bearer t");
  });

  it("refreshes the session once on a 401 and retries with the new token", async () => {
    writeSession(SESSION);
    fetchMock
      .mockResolvedValueOnce(json(401, { error: "Token expired", code: "UNAUTHENTICATED" }))
      .mockResolvedValueOnce(
        json(200, { success: true, data: { access_token: "new-token", refresh_token: "refresh-2", expires_at: 1_700_003_600 } })
      )
      .mockResolvedValueOnce(json(200, { success: true, data: { ok: true } }));

    await expect(apiFetch("/users/me", { token: "old-token" })).resolves.toEqual({ ok: true });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/auth\/refresh$/);
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ refresh_token: "refresh-1" });
    expect(authHeader(2)).toBe("Bearer new-token");
    // Identity is kept from the old session; tokens are replaced.
    expect(readSession()).toEqual({
      ...SESSION,
      access_token: "new-token",
      refresh_token: "refresh-2",
      expires_at: 1_700_003_600,
    });
  });

  it("shares one refresh between requests that fail together", async () => {
    writeSession(SESSION);
    let resolveRefresh: (r: Response) => void = () => {};
    fetchMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url.endsWith("/auth/refresh")) return new Promise<Response>((r) => (resolveRefresh = r));
      const auth = new Headers(init?.headers).get("Authorization");
      return Promise.resolve(auth === "Bearer new-token" ? json(200, { success: true, data: url }) : json(401, {}));
    });

    const both = Promise.all([apiFetch("/a", { token: "old-token" }), apiFetch("/b", { token: "old-token" })]);
    await vi.waitFor(() => expect(fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/auth/refresh"))).toHaveLength(1));
    resolveRefresh(json(200, { success: true, data: { access_token: "new-token", refresh_token: "refresh-2" } }));

    await expect(both).resolves.toEqual([expect.stringMatching(/\/a$/), expect.stringMatching(/\/b$/)]);
    expect(fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/auth/refresh"))).toHaveLength(1);
  });

  it("signs out (reason: expired) when the refresh fails", async () => {
    writeSession(SESSION);
    const listener = vi.fn();
    const unsubscribe = subscribeToSession(listener);
    fetchMock.mockResolvedValueOnce(json(401, {})).mockResolvedValueOnce(json(401, { error: "Invalid refresh token" }));

    const err = await apiFetch("/users/me", { token: "old-token" }).catch((e: unknown) => e);
    unsubscribe();

    expect((err as ApiError).status).toBe(401);
    expect(readSession()).toBeNull();
    expect(listener).toHaveBeenCalledWith(null, "expired");
  });

  it("signs out when there is no refresh token to use (sessions saved before refresh existed)", async () => {
    writeSession({ ...SESSION, refresh_token: undefined });
    fetchMock.mockResolvedValueOnce(json(401, {}));
    await apiFetch("/users/me", { token: "old-token" }).catch(() => {});
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readSession()).toBeNull();
  });

  it("leaves an anonymous 401 (e.g. a wrong password) to the calling page", async () => {
    writeSession(SESSION);
    fetchMock.mockResolvedValueOnce(json(401, { error: "Invalid login credentials" }));
    const err = await apiFetch("/auth/login", { method: "POST" }).catch((e: unknown) => e);
    expect((err as ApiError).message).toBe("Invalid login credentials");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readSession()).toEqual(SESSION);
  });
});
