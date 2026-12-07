// @vitest-environment jsdom
// Only a business ever goes into the dashboard's context. A mutation that answers
// { success, message } once replaced it, blanking the name and requesting
// /businesses/undefined/owner/photos.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { Business } from "@/lib/directory";
import { BusinessProvider, isBusinessRecord, useBusiness } from "./BusinessContext";

const resource = vi.hoisted(() => ({ setData: vi.fn(), refetch: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ logout: vi.fn() }) }));
vi.mock("@/lib/useApiResource", () => ({
  useApiResource: () => ({
    data: { id: 51, slug: "qa-fixbill-2", name: "QA Fixbill 2" },
    loading: false,
    error: null,
    refetch: resource.refetch,
    setData: resource.setData,
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("isBusinessRecord", () => {
  it("accepts a business and refuses an envelope or nothing", () => {
    expect(isBusinessRecord({ id: 51, slug: "qa-fixbill-2", name: "QA Fixbill 2" })).toBe(true);
    expect(isBusinessRecord({ success: true, message: "Upgrade payment confirmed" })).toBe(false);
    expect(isBusinessRecord({ id: 51, slug: "", name: "x" })).toBe(false);
    expect(isBusinessRecord(undefined)).toBe(false);
  });
});

describe("BusinessProvider setBusiness", () => {
  function Probe({ next }: { next: unknown }) {
    const { business, setBusiness } = useBusiness();
    return (
      <button type="button" onClick={() => setBusiness(next as Business)}>
        {business.name}
      </button>
    );
  }

  it("stores a business", () => {
    const fresh = { id: 51, slug: "qa-fixbill-2", name: "QA Fixbill 2", business_tier: "premium" };
    render(<BusinessProvider><Probe next={fresh} /></BusinessProvider>);
    act(() => screen.getByRole("button", { name: "QA Fixbill 2" }).click());
    expect(resource.setData).toHaveBeenCalledWith(fresh);
    expect(resource.refetch).not.toHaveBeenCalled();
  });

  it("reloads instead of storing anything else", () => {
    render(<BusinessProvider><Probe next={{ success: true, message: "Upgrade payment confirmed" }} /></BusinessProvider>);
    act(() => screen.getByRole("button", { name: "QA Fixbill 2" }).click());
    expect(resource.setData).not.toHaveBeenCalled();
    expect(resource.refetch).toHaveBeenCalledTimes(1);
  });
});
