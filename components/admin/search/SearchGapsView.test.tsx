// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { SearchGaps } from "@/lib/admin/searchGaps";
import SearchGapsView from "./SearchGapsView";

const mocks = vi.hoisted(() => ({ apiFetch: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token", useAuth: () => ({ user: { user_id: "u1", access_token: "token" } }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => mocks }));
vi.mock("@/lib/api", async (original) => ({ ...(await original<object>()), apiFetch: mocks.apiFetch }));

const seen = "2026-12-28T00:00:00Z";
const books = { id: 15, name: "Books, Games & Media", slug: "books-games-media" };
const lotus = { id: 59, name: "The Jade Lotus" };
const GAPS: SearchGaps = {
  to_do: [
    {
      category: books, times: 66, empty_visits: { times: 63, last_seen: seen }, live_count: 1, live: [lotus],
      words: [{ query: "cassette tapes", times: 1, last_seen: seen }],
      leads: [{ id: 4, kind: "invite", name: "Grassroots Books", reason: "Used books.", link: null, business_id: null, status: "todo", contacted_at: null, joined: null }],
    },
  ],
  unsorted: [{ query: "earbuds", times: 1, last_seen: seen }],
  covered: { sections: [], words: [{ query: "yoga", times: 6, last_seen: seen, business_ids: [80, 81], businesses: [{ id: 80, name: "Temple Yoga Reno" }] }] },
  ignored: [], leads_without_section: [], words_left_out: 0,
};

beforeEach(() => {
  mocks.apiFetch.mockReset().mockImplementation(async (path: string) => {
    if (path.startsWith("/admin/search-gaps?")) return GAPS;
    if (path === "/categories") return [books];
    if (path === "/team/todos") return { locked: false, open_count: 0, mine: [], others: [{ user_id: "b", name: "Bella", todos: [] }] };
    return null;
  });
});
afterEach(cleanup);

const sent = (path: string) => mocks.apiFetch.mock.calls.filter(([called, options]) => called === path && options.body).map(([, options]) => [options.method, JSON.parse(options.body)]);

it("leads each section with what to do, and says what a listing covers now", async () => {
  render(<SearchGapsView days={90} />);
  expect(await screen.findByText("Invite Grassroots Books")).toBeTruthy();
  expect(screen.getByText(/opened this section 63 times/).textContent).toContain("The Jade Lotus is the only listing there now.");
  expect(screen.getByText("yoga").closest("span")!.textContent).toContain("now finds Temple Yoga Reno");
});

it("marks a business contacted, hands it to a teammate, and rules out every wrong match", async () => {
  render(<SearchGapsView days={90} />);
  fireEvent.click(await screen.findByRole("button", { name: "I contacted Grassroots Books" }));
  await waitFor(() => expect(sent("/admin/search-leads/4")).toEqual([["PUT", { status: "contacted" }]]));

  const give = await screen.findByLabelText<HTMLSelectElement>("Give Grassroots Books to someone on the team");
  await waitFor(() => expect(give.disabled).toBe(false));
  fireEvent.change(give, { target: { value: "b" } });
  await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Added to Bella's to-do list."));
  expect(sent("/team/todos")).toEqual([["POST", { title: "Invite Grassroots Books (Books, Games & Media). Used books.", assigned_to: "b" }]]);

  fireEvent.click(screen.getByRole("button", { name: "That's not what “yoga” meant" }));
  await waitFor(() => expect(sent("/admin/search-gaps/words")).toEqual([["PUT", { query: "yoga", not_business_ids: [80, 81] }]]));
});
