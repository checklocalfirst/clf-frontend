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
});
