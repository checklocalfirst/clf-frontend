// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NeedsAttentionProvider } from "@/components/admin/NeedsAttentionProvider";
import type { Visit } from "@/lib/team/appointments";
import { greeting } from "./Greeting";
import { whatsNew } from "./AtAGlance";
import HomeView from "./HomeView";
import { visitsAhead } from "./Waiting";

const mocks = vi.hoisted(() => ({ apiFetch: vi.fn(), type: "admin" }));
vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token", useAuth: () => ({ user: { user_id: "u1", access_token: "token", accountType: mocks.type } }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock("@/lib/api", async (original) => ({ ...(await original<object>()), apiFetch: mocks.apiFetch }));

const NO_ONE = { businesses: 0, members: 0, freeAccounts: 0 };
const STATS = {
  businesses: { premium: 40, freePremium: 17, basic: 1, unpaid: 11 },
  members: 4,
  freeAccounts: 26,
  newLastDay: { businesses: 1, members: 0, freeAccounts: 2 },
  newLastWeek: { businesses: 1, members: 1, freeAccounts: 4 },
  visits: { today: 38, lastWeek: 214, since: "2026-12-20" },
};

let answers: Record<string, unknown>;
beforeEach(() => {
  mocks.type = "admin";
  answers = {
    "/users/me": { first_name: "Tessa" },
    "/admin/needs-attention": { incomplete: [], never_signed_in: [], ready_for_review: [], photos_pending: 0, reviews_pending: 0 },
    "/team/updates/counts": { to_read: 0, drafts: 0 },
    "/team/updates": { to_read: [], earlier: [], finished: [], last_checked_in: null, drafts: [], people: [] },
    "/team/todos": { locked: false, open_count: 0, mine: [], others: [] },
    "/team/appointments": { visits: [] },
    "/admin/stats": STATS,
    "/admin/analytics": { totalsByType: {}, topBusinesses: [{ business: { name: "Little Inks", slug: "little-inks" }, total: 71 }] },
  };
  mocks.apiFetch.mockImplementation(async (path: string) => {
    if (!(path in answers)) throw new Error(`unexpected ${path}`);
    return answers[path];
  });
});
afterEach(cleanup);

const visit = (extra: Partial<Visit>) => ({ status: "booked", date: "2026-12-30", start: "10:00", ...extra }) as Visit;

describe("HomeView", () => {
  it("tells an admin what's waiting, with a way to each", async () => {
    answers["/admin/needs-attention"] = { ...(answers["/admin/needs-attention"] as object), reviews_pending: 3 };
    answers["/team/updates/counts"] = { to_read: 1, drafts: 2 };
    render(<NeedsAttentionProvider><HomeView /></NeedsAttentionProvider>);
    expect((await screen.findByRole("link", { name: "Review: 3 things to approve" })).getAttribute("href")).toBe("/admin/team/listings?tab=approve");
    expect((await screen.findByRole("link", { name: "Read: 1 message to read" })).getAttribute("href")).toBe("#messages");
    expect(screen.getByText("2 write-ups need your OK")).toBeTruthy();
    expect(await screen.findByText("Little Inks")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: /^Good \w+, Tessa$/ })).toBeTruthy();
  });

  it("shows an admin each plan, members, free accounts and visits on their own", async () => {
    render(<NeedsAttentionProvider><HomeView /></NeedsAttentionProvider>);
    expect((await screen.findByText("Premium businesses")).parentElement?.textContent).toBe("Premium businesses4017 on free Premium");
    expect(screen.getByText("Basic businesses").parentElement?.textContent).toBe("Basic businesses111 more haven't paid yet");
    expect(screen.getByText("Local members").parentElement?.textContent).toContain("4");
    expect(screen.getByText("Free accounts").parentElement?.textContent).toContain("26");
    expect(screen.getByText("Site visits today").parentElement?.textContent).toBe("Site visits today38214 in the last 7 days");
  });

  it("says so when nothing is waiting", async () => {
    render(<NeedsAttentionProvider><HomeView /></NeedsAttentionProvider>);
    expect(await screen.findByText(/Nothing\. You're all caught up\./)).toBeTruthy();
  });

  it("doesn't say all caught up when something couldn't load", async () => {
    delete answers["/team/updates/counts"];
    render(<NeedsAttentionProvider><HomeView /></NeedsAttentionProvider>);
    expect(await screen.findByText(/Some of this couldn't load/)).toBeTruthy();
    expect(screen.queryByText(/Nothing\. You're all caught up\./)).toBeNull();
  });

  it("never asks for admin numbers for a team account", async () => {
    mocks.type = "team";
    render(<HomeView />);
    expect(await screen.findByText("From the Team")).toBeTruthy();
    expect(screen.queryByText("How We're Growing")).toBeNull();
    expect(mocks.apiFetch.mock.calls.filter(([path]) => String(path).startsWith("/admin"))).toEqual([]);
  });
});

it("visitsAhead leaves out visits that started, were cancelled or are done", () => {
  const later = visit({ start: "14:00" });
  const tomorrow = visit({ date: "2026-12-31", start: "09:00" });
  expect(visitsAhead([tomorrow, visit({}), visit({ start: "15:00", status: "cancelled" }), later], "2026-12-30 12:00")).toEqual([later, tomorrow]);
});

it("greets by Reno's clock", () => {
  expect(greeting(new Date("2026-12-30T16:00:00Z"))).toBe("Good Morning");
  expect(greeting(new Date("2026-12-30T21:00:00Z"))).toBe("Good Afternoon");
  expect(greeting(new Date("2026-12-31T04:00:00Z"))).toBe("Good Evening");
});

it("whatsNew leads with the last day, then the week", () => {
  expect(whatsNew(STATS)).toEqual({ title: "3 new in the last day", detail: "1 business and 2 free accounts. 6 new in the last 7 days." });
  expect(whatsNew({ newLastDay: NO_ONE, newLastWeek: STATS.newLastWeek }).title).toBe("6 new in the last 7 days");
  expect(whatsNew({ newLastDay: NO_ONE, newLastWeek: NO_ONE }).title).toBe("No one new in the last 7 days");
});
