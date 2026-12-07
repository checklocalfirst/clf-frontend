// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, ERROR_MESSAGES, apiFetch, parseApiError } from "./api";
import { readSession, sessionFromAuthResponse, subscribeToSession, writeSession, type Session } from "./session";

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

  it("keeps the API's advice for a rate limit on one field (too many wrong reset codes)", () => {
    const message = "Too many wrong codes for this email. Request a new code, then try again.";
    const err = parseApiError(429, { success: false, error: message, code: "RATE_LIMITED", fields: { code: message } });
    expect(err.message).toBe(message);
    expect(err.fields).toEqual({ code: message });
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
  // Not due to expire: the 401 tests are about a token the API refuses anyway.
  expires_at: Math.floor(Date.now() / 1000) + 3600,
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
      receivedAt: expect.any(Number),
    });
  });

  describe("renewing the session before it runs out", () => {
    const now = () => Math.floor(Date.now() / 1000);
    const refreshed = () => json(200, { success: true, data: { access_token: "new-token", refresh_token: "refresh-2", expires_at: now() + 3600 } });
    const refreshCalls = () => fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/auth/refresh"));

    it("renews an expired session before sending, so the API never answers 401", async () => {
      writeSession({ ...SESSION, expires_at: now() - 60 });
      fetchMock.mockResolvedValueOnce(refreshed()).mockResolvedValueOnce(json(200, { success: true, data: { ok: true } }));

      await expect(apiFetch("/favorites", { token: "old-token" })).resolves.toEqual({ ok: true });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[0][0]).toMatch(/\/auth\/refresh$/);
      expect(authHeader(1)).toBe("Bearer new-token");
      expect(readSession()?.access_token).toBe("new-token");
    });

    it("renews a session within 30 seconds of expiring", async () => {
      writeSession({ ...SESSION, expires_at: now() + 10 });
      fetchMock.mockResolvedValueOnce(refreshed()).mockResolvedValueOnce(json(200, { success: true, data: { ok: true } }));
      await apiFetch("/favorites", { token: "old-token" });
      expect(refreshCalls()).toHaveLength(1);
      expect(authHeader(1)).toBe("Bearer new-token");
    });

    it("leaves a session with time left alone", async () => {
      writeSession({ ...SESSION, expires_at: now() + 600 });
      fetchMock.mockResolvedValueOnce(json(200, { success: true, data: { ok: true } }));
      await apiFetch("/favorites", { token: "old-token" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(authHeader(0)).toBe("Bearer old-token");
    });

    it("shares one renewal between requests sent together", async () => {
      writeSession({ ...SESSION, expires_at: now() - 60 });
      fetchMock.mockImplementation(async (input) =>
        String(input).endsWith("/auth/refresh") ? refreshed() : json(200, { success: true, data: String(input) })
      );
      await Promise.all([apiFetch("/a", { token: "old-token" }), apiFetch("/b", { token: "old-token" })]);
      expect(refreshCalls()).toHaveLength(1);
      expect(fetchMock.mock.calls.filter(([u]) => !String(u).endsWith("/auth/refresh")).map(([, init]) => new Headers(init?.headers).get("Authorization"))).toEqual([
        "Bearer new-token",
        "Bearer new-token",
      ]);
    });

    it("never renews a session that arrived in the last minute (a backstop against loops)", async () => {
      writeSession({ ...SESSION, expires_at: now() - 60, receivedAt: now() - 30 });
      fetchMock.mockResolvedValueOnce(json(200, { success: true, data: { ok: true } }));
      await apiFetch("/favorites", { token: "old-token" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(authHeader(0)).toBe("Bearer old-token");
    });

    describe("when the device clock is 65 minutes fast", () => {
      const serverNow = () => now() - 65 * 60;
      /** What the API sends: expires_at by its own clock, an hour after it issued the token. */
      const fromApi = (accessToken: string) => ({
        access_token: accessToken,
        refresh_token: "refresh-2",
        expires_at: serverNow() + 3600,
        expires_in: 3600,
      });
      /** An unsigned JWT issued now by the server's clock, like Supabase's. */
      const jwt = () => `h.${Buffer.from(JSON.stringify({ iat: serverNow(), exp: serverNow() + 3600 })).toString("base64url")}.s`;
      const signIn = (data: object) => writeSession(sessionFromAuthResponse({ ...SESSION, ...data })!);

      afterEach(() => vi.useRealTimers());

      it("doesn't renew a new session over and over (one request, no refresh)", async () => {
        signIn(fromApi("old-token"));
        fetchMock.mockImplementation(async () => json(200, { success: true, data: [] }));
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.now() + 5 * 60_000); // past the one-minute backstop
        for (let i = 0; i < 3; i++) await apiFetch("/favorites", { token: "old-token" });
        expect(refreshCalls()).toHaveLength(0);
        expect(fetchMock).toHaveBeenCalledTimes(3);
      });

      it("renews it when it really runs out, by the device's clock", async () => {
        signIn(fromApi("old-token"));
        fetchMock.mockImplementation(async (input) =>
          String(input).endsWith("/auth/refresh") ? json(200, { success: true, data: fromApi("new-token") }) : json(200, { success: true, data: [] })
        );
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.now() + 3590 * 1000);
        await apiFetch("/favorites", { token: "old-token" });
        expect(refreshCalls()).toHaveLength(1);
        expect(readSession()?.access_token).toBe("new-token");
      });

      it("works out the lifetime from the token when the API doesn't send expires_in", async () => {
        signIn({ access_token: jwt(), refresh_token: "refresh-2", expires_at: serverNow() + 3600 }); // no expires_in
        const token = readSession()!.access_token;
        fetchMock.mockImplementation(async () => json(200, { success: true, data: [] }));
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.now() + 5 * 60_000);
        await apiFetch("/favorites", { token });
        expect(refreshCalls()).toHaveLength(0);
      });

      it("renews a session saved before the fix once, then not again", async () => {
        writeSession({ ...SESSION, expires_at: serverNow() + 3600 }); // looks an hour past expiry here
        fetchMock.mockImplementation(async (input) =>
          String(input).endsWith("/auth/refresh") ? json(200, { success: true, data: fromApi("new-token") }) : json(200, { success: true, data: [] })
        );
        await apiFetch("/favorites", { token: "old-token" });
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.now() + 5 * 60_000);
        await apiFetch("/favorites", { token: readSession()!.access_token });
        await apiFetch("/favorites", { token: readSession()!.access_token });
        expect(refreshCalls()).toHaveLength(1);
      });
    });

    it.each([401, 400])("ends the session at once when the API refuses the early renewal (%i): one request, not three", async (status) => {
      writeSession({ ...SESSION, expires_at: now() - 60 });
      const listener = vi.fn();
      const unsubscribe = subscribeToSession(listener);
      fetchMock.mockImplementation(async () => json(status, { error: "Invalid refresh token" }));

      const err = await apiFetch("/favorites", { token: "old-token" }).catch((e: unknown) => e);
      unsubscribe();

      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(401);
      expect((err as ApiError).message).toBe(ERROR_MESSAGES.sessionExpired);
      expect(fetchMock).toHaveBeenCalledTimes(1); // just the refresh; /favorites never went
      expect(readSession()).toBeNull();
      expect(listener).toHaveBeenCalledWith(null, "expired");
    });

    it("uses another tab's renewal if it landed while this tab's was refused", async () => {
      writeSession({ ...SESSION, expires_at: now() - 60 });
      fetchMock.mockImplementation(async (input, init) => {
        if (!String(input).endsWith("/auth/refresh")) return json(200, { success: true, data: new Headers(init?.headers).get("Authorization") });
        writeSession({ ...SESSION, access_token: "other-tab-token", expires_at: now() + 3600 });
        return json(401, { error: "Invalid refresh token" });
      });
      await expect(apiFetch("/favorites", { token: "old-token" })).resolves.toBe("Bearer other-tab-token");
      expect(readSession()?.access_token).toBe("other-tab-token");
    });

    it("sends with the current token when the early renewal can't reach the API", async () => {
      writeSession({ ...SESSION, expires_at: now() + 10 });
      fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce(json(200, { success: true, data: { ok: true } }));
      await expect(apiFetch("/favorites", { token: "old-token" })).resolves.toEqual({ ok: true });
      expect(authHeader(1)).toBe("Bearer old-token");
      expect(readSession()?.access_token).toBe("old-token");
    });

    it("then falls back to the 401 path if that token has run out", async () => {
      writeSession({ ...SESSION, expires_at: now() - 60 });
      fetchMock
        .mockRejectedValueOnce(new TypeError("Failed to fetch")) // early renewal: offline for a moment
        .mockResolvedValueOnce(json(401, { error: "Token expired" }))
        .mockResolvedValueOnce(json(200, { success: true, data: { access_token: "new-token", refresh_token: "refresh-2" } }))
        .mockResolvedValueOnce(json(200, { success: true, data: { ok: true } }));
      await expect(apiFetch("/favorites", { token: "old-token" })).resolves.toEqual({ ok: true });
      expect(refreshCalls()).toHaveLength(2);
      expect(authHeader(3)).toBe("Bearer new-token");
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

describe("apiFetch: rebuilding public listings after a change", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** The requests made to the website's own /api/revalidate, as [token, body]. */
  function revalidations(): [string | null, unknown][] {
    return fetchMock.mock.calls
      .filter(([url]) => url === "/api/revalidate")
      .map(([, init]) => [new Headers(init?.headers).get("Authorization"), JSON.parse(String(init?.body))]);
  }

  it("asks for the listing page to be rebuilt after a successful owner change", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { success: true, data: { ok: true } })).mockResolvedValue(json(200, {}));
    await expect(apiFetch("/businesses/hook-shop/hours", { method: "PUT", token: "t1", body: "{}" })).resolves.toEqual({ ok: true });
    expect(revalidations()).toEqual([["Bearer t1", { slug: "hook-shop" }]]);
  });

  it("doesn't for reads, failed writes, or anonymous requests", async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { success: true, data: {} }))
      .mockResolvedValueOnce(json(400, { error: "Pick an opening time." }))
      .mockResolvedValueOnce(json(200, { success: true, data: {} }));
    await apiFetch("/businesses/read-shop", { token: "t1" });
    await apiFetch("/businesses/failed-shop/hours", { method: "PUT", token: "t1", body: "{}" }).catch(() => {});
    await apiFetch("/businesses/anon-shop/track", { method: "POST", body: "{}" });
    expect(revalidations()).toEqual([]);
  });

  it("uses the renewed token when the change needed a session refresh", async () => {
    writeSession({ ...SESSION, access_token: "old-token" });
    fetchMock
      .mockResolvedValueOnce(json(401, { error: "Token expired" }))
      .mockResolvedValueOnce(
        json(200, { success: true, data: { access_token: "new-token", refresh_token: "refresh-2", expires_at: Math.floor(Date.now() / 1000) + 3600 } })
      )
      .mockResolvedValueOnce(json(200, { success: true, data: {} }))
      .mockResolvedValue(json(200, {}));
    await apiFetch("/admin/businesses/41/status", { method: "PATCH", token: "old-token", body: "{}" });
    expect(revalidations()).toEqual([["Bearer new-token", { businessId: 41 }]]);
  });

  it("never fails the change when the rebuild can't be asked for", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(json(200, { success: true, data: { saved: 1 } })).mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(apiFetch("/businesses/offline-shop", { method: "PATCH", token: "t1", body: "{}" })).resolves.toEqual({ saved: 1 });
  });
});
