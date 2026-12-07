import { afterEach, describe, expect, it, vi } from "vitest";
import { getFavorites } from "./favorites";

const apiFetch = vi.hoisted(() => vi.fn());
vi.mock("./api", () => ({ apiFetch }));

afterEach(() => {
  vi.clearAllMocks();
});

describe("getFavorites", () => {
  it("shares one request between calls made while it's on its way", async () => {
    apiFetch.mockResolvedValueOnce([{ business_id: 9 }]);
    const [a, b] = await Promise.all([getFavorites("t1"), getFavorites("t1")]);
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(apiFetch).toHaveBeenCalledWith("/favorites", { token: "t1" });
    expect(a).toEqual([{ business_id: 9 }]);
    expect(b).toBe(a);
  });

  it("asks again once the answer is in, and separately for another token", async () => {
    apiFetch.mockResolvedValue([]);
    await getFavorites("t1");
    await Promise.all([getFavorites("t1"), getFavorites("t2")]);
    expect(apiFetch).toHaveBeenCalledTimes(3);
  });

  it("shares a failure too, then tries afresh", async () => {
    apiFetch.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce([]);
    const results = await Promise.allSettled([getFavorites("t1"), getFavorites("t1")]);
    expect(results.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    await expect(getFavorites("t1")).resolves.toEqual([]);
    expect(apiFetch).toHaveBeenCalledTimes(2);
  });
});
