// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import FindBox from "./FindBox";

const mocks = vi.hoisted(() => ({ push: vi.fn(), board: vi.fn(), businesses: vi.fn(), people: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { user_id: "me", access_token: "t" } }) }));
vi.mock("@/lib/team/listingsBoard", async (real) => ({ ...(await real<object>()), getListingsBoard: mocks.board }));
vi.mock("@/lib/admin/businesses", async (real) => ({ ...(await real<object>()), listAdminBusinesses: mocks.businesses }));
vi.mock("@/lib/admin/users", async (real) => ({ ...(await real<object>()), listAdminUsers: mocks.people }));

function setup(isAdmin: boolean) {
  vi.useFakeTimers();
  Element.prototype.scrollIntoView = vi.fn();
  mocks.board.mockResolvedValue([
    { business_id: 2, name: "The Nest", slug: "the-nest", stage: "live", percent: 90, we_can_do: [], need_from_owner: [] },
  ]);
  mocks.businesses.mockResolvedValue({ data: [] });
  mocks.people.mockResolvedValue({ data: [{ user_id: "u", first_name: "Nestor", last_name: "Lee", email: "n@example.com", account_type: "user" }] });
  render(<FindBox isAdmin={isAdmin} menu={[{ label: "Home", href: "/admin" }]} />);
  return screen.getByRole("combobox");
}

async function type(box: HTMLElement, value: string) {
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value } });
  await act(() => vi.advanceTimersByTimeAsync(300));
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("FindBox", () => {
  it("finds businesses and people, and the keyboard opens one", async () => {
    const box = setup(true);
    expect(mocks.board).not.toHaveBeenCalled();
    await type(box, "nest");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["The NestLive", "Nestor LeeShopper, n@example.com"]);
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[1].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(mocks.push).toHaveBeenCalledWith("/admin/users/u");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("never asks the admin-only API for a team account", async () => {
    await type(setup(false), "nest");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(mocks.people).not.toHaveBeenCalled();
    expect(mocks.businesses).not.toHaveBeenCalled();
  });

  it("says when nothing matches", async () => {
    await type(setup(true), "zzz");
    expect(screen.getByRole("status").textContent).toContain("Nothing found for “zzz”");
  });
});
