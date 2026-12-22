import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("next.config.ts", () => {
  it("lets only this project's public Storage photos through the image optimiser", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abcd.supabase.co");
    const { default: config } = await import("./next.config");
    expect(config.images?.remotePatterns).toEqual([
      { protocol: "https", hostname: "abcd.supabase.co", port: "", pathname: "/storage/v1/object/public/**", search: "" },
    ]);
  });

  it("refuses to build without NEXT_PUBLIC_SUPABASE_URL rather than allowing every host", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    await expect(import("./next.config")).rejects.toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("moves a category on its own to its page, but not a search or a location within one", async () => {
    const { default: config } = await import("./next.config");
    const [rule] = await config.redirects!();
    expect(rule).toMatchObject({ source: "/search", destination: "/categories/:category", permanent: true });
    expect(rule.missing?.map((m) => ("key" in m ? m.key : null))).toEqual(["q", "near", "lat"]);
  });

  it("sends the security headers with every page and file", async () => {
    const { default: config } = await import("./next.config");
    const rules = await config.headers!();
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
    const headers = Object.fromEntries(rules[0].headers.map((h) => [h.key, h.value]));
    expect(headers).toMatchObject({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy": "frame-ancestors 'none'",
    });
    // Off: features the site never uses. On for this site only: "Near me" on search.
    expect(headers["Permissions-Policy"]).toContain("camera=()");
    expect(headers["Permissions-Policy"]).toContain("microphone=()");
    expect(headers["Permissions-Policy"]).toContain("geolocation=(self)");
    // Chrome warns on every page about features it doesn't recognise, such as bluetooth.
    expect(headers["Permissions-Policy"]).not.toContain("bluetooth");
    // Stripe's wallets need the payment feature: never switch it off here.
    expect(headers["Permissions-Policy"]).not.toContain("payment");
    // Not a full CSP yet (Stripe and Next's inline scripts): only frame-ancestors.
    expect(headers["Content-Security-Policy"]).not.toMatch(/script-src|default-src/);
  });
});
