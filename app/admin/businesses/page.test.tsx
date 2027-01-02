// @vitest-environment jsdom
// The admin Businesses list: finding a business by name, A to Z order, and keeping the
// search in the address so Back returns to the same list.
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import AdminBusinessesPage from "./page";

const api = vi.hoisted(() => ({ listAdminBusinesses: vi.fn() }));

// A tiny stand-in for the address bar: replace() changes it and re-renders the page.
const address = vi.hoisted(() => {
  let search = "";
  const listeners = new Set<() => void>();
  return {
    get: () => search,
    set(next: string) {
      search = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
});
const replace = vi.hoisted(() => vi.fn());

vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/businesses",
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(useSyncExternalStore(address.subscribe, address.get)),
}));
vi.mock("@/lib/auth", () => ({
  useToken: () => "admin-token",
  useAuth: () => ({ user: { user_id: "admin-1", access_token: "admin-token" } }),
}));
vi.mock("@/components/admin/PremiumCheckinPanel", () => ({ default: () => null }));
vi.mock("@/lib/admin/businesses", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/businesses")>()),
  ...api,
}));

function business(id: number, name: string) {
  return { id, name, status: "approved", business_tier: "basic", created_at: "2026-12-01T00:00:00Z" };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  address.set("");
  replace.mockReset().mockImplementation((url: string) => address.set(url.split("?")[1] ?? ""));
  api.listAdminBusinesses.mockReset().mockResolvedValue({
    data: [business(7, "Black Hole Body Piercing")],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function renderPage() {
  await act(async () => {
    render(<AdminBusinessesPage />);
  });
}

describe("admin Businesses list", () => {
  it("searches by name once typing pauses, and says how many match", async () => {
    await renderPage();
    expect(api.listAdminBusinesses).toHaveBeenLastCalledWith("admin-token", { page: 1, limit: 20, status: undefined, q: "", sort: "newest" });

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "hole " } });
    expect(replace).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(replace).toHaveBeenLastCalledWith("/admin/businesses?q=hole", { scroll: false });
    expect(api.listAdminBusinesses).toHaveBeenLastCalledWith("admin-token", { page: 1, limit: 20, status: undefined, q: "hole", sort: "newest" });
    // The trailing space typed stays in the box, so the next word can follow it.
    expect(screen.getByRole("searchbox")).toHaveProperty("value", "hole ");
    expect(await screen.findByText("1 match")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Black Hole Body Piercing" }).getAttribute("href")).toBe("/admin/businesses/7");
  });

  it("orders A to Z, keeping the search and status but going back to page 1", async () => {
    address.set("q=hole&status=approved&page=3");
    await renderPage();
    expect(screen.getByRole("searchbox")).toHaveProperty("value", "hole");

    await act(async () => {
      fireEvent.change(screen.getByRole("combobox", { name: "Order" }), { target: { value: "name" } });
    });
    expect(replace).toHaveBeenLastCalledWith("/admin/businesses?q=hole&status=approved&sort=name", { scroll: false });
    expect(api.listAdminBusinesses).toHaveBeenLastCalledWith("admin-token", { page: 1, limit: 20, status: "approved", q: "hole", sort: "name" });
  });

  it("shows the search from the address after Back, and says what to try when nothing matches", async () => {
    api.listAdminBusinesses.mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } });
    await renderPage();
    await act(async () => address.set("q=zzz"));
    expect(screen.getByRole("searchbox")).toHaveProperty("value", "zzz");
    expect(await screen.findByText(/No businesses have “zzz” in their name\. Check the spelling/)).toBeTruthy();
  });
});
