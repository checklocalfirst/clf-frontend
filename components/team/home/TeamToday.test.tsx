// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import type { BoardUpdate, MessageBoard, TodoLists } from "@/lib/team/messageBoard";
import TeamToday from "./TeamToday";

const mocks = vi.hoisted(() => ({ apiFetch: vi.fn(), success: vi.fn(), error: vi.fn(), type: "team" }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token", useAuth: () => ({ user: { user_id: "u1", access_token: "token", accountType: mocks.type } }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: mocks.success, error: mocks.error }) }));
vi.mock("@/lib/api", async (original) => ({ ...(await original<object>()), apiFetch: mocks.apiFetch }));

const update = (id: number, title: string, extra: Partial<BoardUpdate> = {}): BoardUpdate => ({
  id, title, body: `About ${title}`, source: "person", by: "Tessa", posted_at: "2026-12-22T20:00:00Z", edited_at: null, can_edit: false, ticked: false, replies: [], readers: null, ...extra,
});
let board: MessageBoard;
let todos: TodoLists;
let fail: Error | null;
/** What was sent, as [method, path, body]. */
let sent: [string, string, unknown][];

beforeEach(() => {
  board = { to_read: [], earlier: [], finished: [], last_checked_in: null, drafts: [], people: [] };
  todos = { locked: false, open_count: 0, mine: [], others: [] };
  sent = [];
  fail = null;
  mocks.apiFetch.mockImplementation(async (path: string, options: { method?: string; body?: string }) => {
    if (!options.method) return path === "/team/todos" ? todos : board;
    if (fail) throw fail;
    sent.push([options.method, path, options.body && JSON.parse(options.body)]);
  });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const open = async () => {
  render(<TeamToday />);
  await screen.findByText("Team message board");
};

describe("TeamToday", () => {
  it("opens the to-do list once the last message is ticked", async () => {
    board.to_read = [update(7, "New planner", { replies: [{ id: 31, by: "Bella", body: "Nice", at: "2026-12-22T21:00:00Z", can_remove: false }] })];
    todos = { locked: true, open_count: 2, mine: [], others: [] };
    await open();
    expect(screen.getByText(/Read and tick the message above and your list opens\. 2 things are waiting on it\./)).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Add to your list" })).toBeNull();

    board = { ...board, to_read: [], earlier: [update(7, "New planner", { ticked: true })] };
    todos = { locked: false, open_count: 1, mine: [{ id: 3, title: "Film a reel", due_date: null, done_at: null, from: "Tessa", can_remove: false, campaign_id: null, posts: [] }], others: [] };
    fireEvent.click(screen.getByRole("checkbox", { name: "I've read this: New planner" }));
    fireEvent.click(await screen.findByRole("checkbox", { name: /Film a reel/ }));
    expect(screen.getByText("You're all caught up.")).toBeTruthy();
    await waitFor(() => expect(sent).toEqual([["PUT", "/team/updates/7/read", { last_reply_id: 31 }], ["PUT", "/team/todos/3/done", { done: true }]]));
  });

  it("leaves a message unticked and says why when ticking fails", async () => {
    board.to_read = [update(7, "New planner")];
    await open();
    fail = new ApiError(404, "That message isn't here anymore. Refresh the page.");
    const box = screen.getByRole<HTMLInputElement>("checkbox", { name: /New planner/ });
    fireEvent.click(box);
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("That message isn't here anymore. Refresh the page."));
    expect(box.checked).toBe(false);
  });

  it("lets an admin reword a write-up before sharing it, and points out private details", async () => {
    board.drafts = [{ id: 9, title: "Pricing", body: "Members pay $50.", created_at: "2026-12-22T20:00:00Z" }];
    await open();
    expect(screen.getByText(/This has a dollar amount in it/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Change the words" }));
    const form = screen.getByRole("form", { name: "Change: Pricing" });
    fireEvent.change(within(form).getByLabelText("Message"), { target: { value: "Prices are settled." } });
    expect(screen.queryByText(/dollar amount/)).toBeNull();
    fireEvent.click(within(form).getByRole("button", { name: "Share with the team" }));
    await waitFor(() => expect(sent).toEqual([["POST", "/team/updates/9/share", { title: "Pricing", body: "Prices are settled." }]]));
  });

  it("shows an admin who has read what, and hands someone a to-do", async () => {
    board.earlier = [update(7, "New planner", { can_edit: true, readers: { read: ["Bella"], waiting: ["Caitlyn", "Justyce"] } })];
    board.people = [{ user_id: "c1", name: "Caitlyn", to_read: 1, last_checked_in: null, started: true }];
    todos.others = [{ user_id: "c1", name: "Caitlyn", todos: [] }];
    await open();
    expect(screen.getByText("Read by Bella. Still to read it: Caitlyn and Justyce.")).toBeTruthy();
    expect(screen.getByText("1 left to read")).toBeTruthy();
    const form = screen.getByRole("form", { name: "Add to Caitlyn's list", hidden: true });
    fireEvent.change(within(form).getByLabelText("Add to Caitlyn's list"), { target: { value: "Pick photos" } });
    fireEvent.submit(form);
    await waitFor(() => expect(sent).toEqual([["POST", "/team/todos", { title: "Pick photos", assigned_to: "c1" }]]));
  });

  it("lets an admin say who hasn't started yet, and when they have", async () => {
    const justyce = { user_id: "j1", name: "Justyce", to_read: 3, last_checked_in: null, started: true };
    board.people = [justyce, { user_id: "a1", name: "Clay", to_read: 0, last_checked_in: null, started: null }];
    await open();
    expect(screen.queryByRole("button", { name: /Clay/ })).toBeNull();
    board = { ...board, people: [{ ...justyce, started: false }] };
    fireEvent.click(screen.getByRole("button", { name: "Justyce hasn't started yet" }));
    fireEvent.click(await screen.findByRole("button", { name: "Justyce has started" }));
    expect(screen.queryByText("3 left to read")).toBeNull();
    await waitFor(() => expect(sent).toEqual([["PUT", "/team/members/j1/started", { started: false }], ["PUT", "/team/members/j1/started", { started: true }]]));
  });

  it("says to read first, and tucks away what everyone has read", async () => {
    board.earlier = [update(7, "New planner", { ticked: true })];
    board.finished = [update(5, "Old news", { ticked: true }), update(4, "Older news", { ticked: true })];
    await open();
    expect(screen.getByText("Read these first. Your to-do list won't show up until you do.")).toBeTruthy();
    expect(screen.getByText("Waiting for others to read (1)")).toBeTruthy();
    const old = screen.getByText("Old messages everyone has read (2)").closest("details")!;
    expect(old.open).toBe(false);
    expect(within(old).getByText("Old news")).toBeTruthy();
    cleanup();

    // Admins are never locked out, so theirs says what happens for the team.
    mocks.type = "admin";
    await open();
    expect(screen.getByText(/The team's to-do lists won't show up until they've read theirs\./)).toBeTruthy();
    mocks.type = "team";
  });

  it("posts a message and a reply", async () => {
    board.earlier = [update(7, "New planner", { ticked: true })];
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Write a message" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Out Friday" } });
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Back Monday." } });
    fireEvent.click(screen.getByRole("button", { name: "Post to the team" }));
    await waitFor(() => expect(screen.queryByLabelText("Title")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Reply", hidden: true }));
    fireEvent.change(screen.getByLabelText("Your reply"), { target: { value: "Got it" } });
    fireEvent.click(screen.getByRole("button", { name: "Post reply", hidden: true }));
    await waitFor(() => expect(sent).toEqual([["POST", "/team/updates", { title: "Out Friday", body: "Back Monday." }], ["POST", "/team/updates/7/replies", { body: "Got it" }]]));
  });
});
