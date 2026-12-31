// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import BookPhotos from "./BookPhotos";

const mocks = vi.hoisted(() => ({ getOpenTimes: vi.fn(), bookVisit: vi.fn(), getMe: vi.fn(), feeOn: false }));
vi.mock("@/lib/visits", async (original) => ({ ...(await original<object>()), getOpenTimes: mocks.getOpenTimes, bookVisit: mocks.bookVisit, get SETUP_FEE_ON() { return mocks.feeOn; } }));
vi.mock("@/lib/users", () => ({ getMe: mocks.getMe }));
vi.mock("@/lib/auth", () => ({ useToken: () => "t" }));
vi.mock("@/components/dashboard/BusinessContext", () => ({
  useBusiness: () => ({
    business: { id: 1, name: "Elm Books", phone: "7755550199", email: "shop@example.com", address: "50 S Virginia St", city: "Reno", state: "NV", zip: "89501", location_types: ["storefront"] },
  }),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  mocks.feeOn = false;
});

it("books a photo visit in a window, with everything but the time filled in", async () => {
  mocks.getMe.mockResolvedValue({ first_name: "Avery", last_name: "Lane", email: "a@example.com", phone: "7755550142" });
  mocks.getOpenTimes.mockResolvedValue({
    week: "2027-01-04",
    days: Array.from({ length: 7 }, (_, i) => ({ date: `2027-01-0${4 + i}`, times: i === 2 ? ["13:30"] : [] })),
    has_earlier: false,
    has_later: false,
    next_open_week: null,
    any_open: true,
  });
  mocks.bookVisit.mockResolvedValue({ when: "Wednesday, January 6 at 1:30 PM", kind: "setup", place: "business", address: "50 S Virginia St", with: "Bella", status: "booked", can_change: true });

  render(<BookPhotos />);
  fireEvent.click(screen.getByRole("button", { name: "Pick a time" }));
  fireEvent.click(await screen.findByRole("button", { name: "Wednesday, January 6 at 1:30 PM" }));
  fireEvent.click(screen.getByRole("button", { name: "Book Wed, Jan 6 at 1:30 PM" }));
  await screen.findByText("You're booked!");
  expect(mocks.getOpenTimes).toHaveBeenCalledWith("setup", "business", undefined);
  expect(mocks.bookVisit).toHaveBeenCalledWith({
    kind: "setup",
    place: "business",
    date: "2027-01-06",
    time: "13:30",
    name: "Avery Lane",
    business_name: "Elm Books",
    phone: "7755550142",
    email: "a@example.com",
    address: "50 S Virginia St, Reno, NV 89501",
  });

  fireEvent.click(screen.getByRole("button", { name: "Back to my listing" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("says it's free during the pilot, then what the $195 covers", () => {
  mocks.getMe.mockReturnValue(new Promise(() => {}));
  render(<BookPhotos />);
  fireEvent.click(screen.getByRole("button", { name: "Pick a time" }));
  expect(screen.getByText(/free during the pilot/)).toBeTruthy();
  expect(document.body.textContent).not.toContain("$195");
  cleanup();

  mocks.feeOn = true;
  render(<BookPhotos />);
  fireEvent.click(screen.getByRole("button", { name: "Pick a time" }));
  expect(screen.getByText("Here's everything you get for $195:")).toBeTruthy();
  expect(screen.getByText("Your story, written for you.")).toBeTruthy();
  expect(document.body.textContent).not.toContain("free during the pilot");
});
