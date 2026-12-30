// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import { weekLabel, type WeekOfTimes } from "@/lib/visits";
import BookVisit from "./BookVisit";

const mocks = vi.hoisted(() => ({ getOpenTimes: vi.fn(), bookVisit: vi.fn() }));
vi.mock("@/lib/visits", async (original) => ({ ...(await original<object>()), ...mocks }));

const week = (monday: string, extra: Partial<WeekOfTimes> = {}): WeekOfTimes => ({
  week: monday,
  days: Array.from({ length: 7 }, (_, i) => ({ date: `2027-01-${String(Number(monday.slice(8)) + i).padStart(2, "0")}`, times: i === 2 ? ["09:00", "13:30"] : [] })),
  has_earlier: false,
  has_later: true,
  next_open_week: null,
  any_open: true,
  ...extra,
});

beforeEach(() => {
  window.scrollTo = vi.fn();
  mocks.getOpenTimes.mockImplementation(async (_kind, _place, asked) => week(asked ?? "2027-01-04"));
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const fill = () => {
  for (const [label, value] of [["Your name", "Avery"], ["Business name", "Elm Books"], ["Phone", "7755550142"], ["Email", "a@example.com"]]) {
    fireEvent.change(screen.getByRole("textbox", { name: label }), { target: { value } });
  }
};
const pickTime = async () => fireEvent.click(await screen.findByRole("button", { name: "Wednesday, January 6 at 1:30 PM" }));

describe("BookVisit", () => {
  it("asks what kind of visit first, and shows no price during the pilot", () => {
    render(<BookVisit />);
    expect(screen.queryByText("Where?")).toBeNull();
    expect(screen.getByText("Free during the pilot")).toBeTruthy();
    expect(document.body.textContent).not.toContain("$195");
  });

  it("offers the right places, and goes on to the next week", async () => {
    render(<BookVisit />);
    fireEvent.click(screen.getByRole("radio", { name: /Help me do it myself/ }));
    await screen.findByText("Jan 4 to 8");
    expect(mocks.getOpenTimes).toHaveBeenCalledWith("help", "zoom", undefined);
    fireEvent.click(screen.getByRole("button", { name: /Next week/ }));
    await screen.findByText("Jan 11 to 15");

    fireEvent.click(screen.getByRole("radio", { name: /Do it all for me/ }));
    expect(screen.queryByRole("radio", { name: "Zoom" })).toBeNull();
    expect(screen.getByRole("textbox", { name: "Shop address" })).toBeTruthy();
    await waitFor(() => expect(mocks.getOpenTimes).toHaveBeenLastCalledWith("setup", "business", undefined));
  });

  it("books, and says who they'll meet", async () => {
    mocks.bookVisit.mockResolvedValue({ when: "Wednesday, January 6 at 1:30 PM", kind: "help", place: "phone", address: null, with: "Bella", status: "booked", can_change: true });
    render(<BookVisit />);
    fireEvent.click(screen.getByRole("radio", { name: /Help me do it myself/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Phone" }));
    fill();
    fireEvent.click(await screen.findByRole("button", { name: "Book my visit" }));
    expect((await screen.findAllByText("Pick a day and time above.")).length).toBeGreaterThan(0);
    expect(mocks.bookVisit).not.toHaveBeenCalled();

    await pickTime();
    fireEvent.click(screen.getByRole("button", { name: "Book Wed, Jan 6 at 1:30 PM" }));
    await screen.findByText("Bella will call you.");
    expect(mocks.bookVisit).toHaveBeenCalledWith({ kind: "help", place: "phone", date: "2027-01-06", time: "13:30", name: "Avery", business_name: "Elm Books", phone: "7755550142", email: "a@example.com" });
  });

  it("keeps what they typed and loads the times again when someone else took it", async () => {
    mocks.bookVisit.mockRejectedValue(new ApiError(409, "Someone just took that time. Pick another one.", { code: "CONFLICT" }));
    render(<BookVisit />);
    fireEvent.click(screen.getByRole("radio", { name: /Help me do it myself/ }));
    fill();
    await pickTime();
    const asked = mocks.getOpenTimes.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: /^Book Wed/ }));
    await screen.findByText(/Someone just took that time/);
    await waitFor(() => expect(mocks.getOpenTimes.mock.calls.length).toBe(asked + 1));
    expect((screen.getByRole("textbox", { name: "Your name" }) as HTMLInputElement).value).toBe("Avery");
    expect(screen.getByRole("button", { name: "Book my visit" })).toBeTruthy();
  });

  it("says so when nobody can take that kind of visit", async () => {
    mocks.getOpenTimes.mockResolvedValue(week("2027-01-04", { any_open: false }));
    render(<BookVisit />);
    fireEvent.click(screen.getByRole("radio", { name: /Help me do it myself/ }));
    expect(await screen.findByText(/Nothing is open for this right now/)).toBeTruthy();
  });
});

it("names weeks that cross two months", () => {
  expect(weekLabel("2026-12-28")).toBe("Dec 28 to Jan 1");
});
