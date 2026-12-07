import { beforeEach, describe, expect, it, vi } from "vitest";

const cache = vi.hoisted(() => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/cache", () => cache);

import { POST } from "./route";

/** A session-shaped token (a JWT; the signature isn't checked here, the API checks it). */
function sessionToken(name: string, expiresInSeconds = 3600): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "HS256" })}.${part({ sub: name, exp: Math.floor(Date.now() / 1000) + expiresInSeconds })}.sig`;
}

const OWNER = sessionToken("owner");
const ADMIN = sessionToken("admin");
const MEMBER = sessionToken("member");

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const ok = (data: unknown) => json(200, { success: true, data });
const refused = (status: number) => json(status, { success: false, error: "No", code: "X" });

/** The API as each person sees it. */
function api(path: string, token: string | null): Response {
  if (token === OWNER) {
    if (path.endsWith("/businesses/me")) return ok({ id: 12, slug: "sage-and-sparrow" });
    if (path.endsWith("/users/me")) return ok({ account_type: "business" });
    if (path.includes("/admin/")) return refused(403);
  }
  if (token === ADMIN) {
    if (path.endsWith("/businesses/me")) return refused(404);
    if (path.endsWith("/users/me")) return ok({ account_type: "admin" });
    if (path.endsWith("/admin/businesses/12")) return ok({ id: 12, slug: "sage-and-sparrow" });
    if (path.includes("/admin/businesses/")) return refused(404);
  }
  if (token === MEMBER) {
    if (path.endsWith("/businesses/me")) return refused(404);
    if (path.endsWith("/users/me")) return ok({ account_type: "user" });
    if (path.includes("/admin/")) return refused(403);
  }
  return refused(401);
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  cache.revalidatePath.mockReset();
  cache.revalidateTag.mockReset();
  fetchMock.mockReset().mockImplementation(async (input, init) => {
    const auth = new Headers(init?.headers).get("Authorization");
    return api(String(input), auth?.replace(/^Bearer /, "") ?? null);
  });
  vi.stubGlobal("fetch", fetchMock);
});

function revalidate(body: unknown, token?: string): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return POST(new Request("http://localhost/api/revalidate", { method: "POST", headers, body: JSON.stringify(body) }));
}

function expectRebuilt(slug: string) {
  expect(cache.revalidatePath).toHaveBeenCalledExactlyOnceWith(`/businesses/${slug}`);
  expect(cache.revalidateTag).toHaveBeenCalledExactlyOnceWith(`business:${slug}`, { expire: 0 });
}

function expectNothingRebuilt() {
  expect(cache.revalidatePath).not.toHaveBeenCalled();
  expect(cache.revalidateTag).not.toHaveBeenCalled();
}

describe("POST /api/revalidate", () => {
  it("rebuilds an owner's own listing, checked with a fresh read of theirs", async () => {
    const res = await revalidate({ slug: "sage-and-sparrow" }, OWNER);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, data: { revalidated: "/businesses/sage-and-sparrow" } });
    expectRebuilt("sage-and-sparrow");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]?.cache).toBe("no-store");
  });

  it("rebuilds an owner's listing named by its id", async () => {
    expect((await revalidate({ businessId: 12 }, OWNER)).status).toBe(200);
    expectRebuilt("sage-and-sparrow");
  });

  it("refuses an owner someone else's listing (403)", async () => {
    expect((await revalidate({ slug: "another-shop" }, OWNER)).status).toBe(403);
    expect((await revalidate({ businessId: 99 }, OWNER)).status).toBe(403);
    expectNothingRebuilt();
  });

  it("rebuilds any listing for an admin, by id (via the admin business read) or by slug", async () => {
    expect((await revalidate({ businessId: 12 }, ADMIN)).status).toBe(200);
    expectRebuilt("sage-and-sparrow");
    cache.revalidatePath.mockReset();
    cache.revalidateTag.mockReset();
    expect((await revalidate({ slug: "another-shop" }, ADMIN)).status).toBe(200);
    expectRebuilt("another-shop");
  });

  it("refuses a business id that doesn't exist (403)", async () => {
    expect((await revalidate({ businessId: 404 }, ADMIN)).status).toBe(403);
    expectNothingRebuilt();
  });

  it("refuses a shopper (403)", async () => {
    expect((await revalidate({ slug: "sage-and-sparrow" }, MEMBER)).status).toBe(403);
    expect((await revalidate({ businessId: 12 }, MEMBER)).status).toBe(403);
    expectNothingRebuilt();
  });

  it("refuses without a session (401), asking the API nothing when the token can't be one", async () => {
    expect((await revalidate({ slug: "sage-and-sparrow" })).status).toBe(401);
    expect((await revalidate({ slug: "sage-and-sparrow" }, "not-a-token")).status).toBe(401);
    expect((await revalidate({ slug: "sage-and-sparrow" }, sessionToken("owner", -60))).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    expectNothingRebuilt();
  });

  it("refuses a session the API doesn't accept (401)", async () => {
    expect((await revalidate({ slug: "sage-and-sparrow" }, sessionToken("signed-out"))).status).toBe(401);
    expectNothingRebuilt();
  });

  it("refuses a body that names no listing (400)", async () => {
    expect((await revalidate({ slug: "../../admin" }, OWNER)).status).toBe(400);
    expect((await revalidate({}, OWNER)).status).toBe(400);
    expectNothingRebuilt();
  });

  it("rebuilds nothing when the API can't answer (502)", async () => {
    fetchMock.mockResolvedValue(json(500, { error: "Down" }));
    expect((await revalidate({ slug: "sage-and-sparrow" }, OWNER)).status).toBe(502);
    expectNothingRebuilt();
  });
});
