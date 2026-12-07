/**
 * The server's API key (SSR_API_KEY) must only ever leave from the website's server.
 * These tests pin the three things that guarantee it; see lib/server/apiHeaders.ts.
 */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SSR_KEY_HEADER, serverApiHeaders } from "./apiHeaders";
import { serverApiHeaders as noHeaders } from "./noApiHeaders";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("serverApiHeaders (server components)", () => {
  it("sends the key in the header the API checks", () => {
    expect(serverApiHeaders({ SSR_API_KEY: " k3y " })).toEqual({ "x-clf-ssr-key": "k3y" });
    expect(SSR_KEY_HEADER).toBe("x-clf-ssr-key");
  });

  it("sends nothing when the key isn't set", () => {
    expect(serverApiHeaders({})).toEqual({});
    expect(serverApiHeaders({ SSR_API_KEY: "  " })).toEqual({});
  });

  it("is marked server-only, so importing it from client code fails the build", () => {
    expect(read("./apiHeaders.ts")).toMatch(/^import "server-only";$/m);
  });
});

describe("#server-api-headers", () => {
  const imports = JSON.parse(read("../../package.json")).imports["#server-api-headers"];

  it("is the real one only for React Server Components", () => {
    expect(imports).toEqual({ "react-server": "./lib/server/apiHeaders.ts", default: "./lib/server/noApiHeaders.ts" });
  });

  it("is empty everywhere else, whatever the environment holds", () => {
    vi.stubEnv("SSR_API_KEY", "k3y");
    expect(noHeaders()).toEqual({});
    expect(read("./noApiHeaders.ts")).not.toMatch(/process\.env|SSR_API_KEY/);
  });

  it("isn't added by apiFetch outside server components (tests resolve the default)", async () => {
    vi.stubEnv("SSR_API_KEY", "k3y");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, data: [] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { apiFetch } = await import("../api");
    await apiFetch("/businesses");
    const headers = new Headers((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers);
    expect(headers.has("x-clf-ssr-key")).toBe(false);
  });
});

describe("apiFetch on the server", () => {
  it("adds whatever the server headers module returns", async () => {
    vi.doMock("#server-api-headers", () => ({ serverApiHeaders: () => serverApiHeaders({ SSR_API_KEY: "k3y" }) }));
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, data: [] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { apiFetch } = await import("../api");
    await apiFetch("/businesses", { next: { revalidate: 60 } } as RequestInit);
    const headers = new Headers((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers);
    expect(headers.get("x-clf-ssr-key")).toBe("k3y");
    vi.doUnmock("#server-api-headers");
  });
});
