// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { AppointmentsWeek, VisitDetail } from "@/lib/team/appointments";
import AppointmentsView from "./AppointmentsView";

const mocks = vi.hoisted(() => ({ getWeek: vi.fn(), getVisit: vi.fn(), markVisitDone: vi.fn(), moveVisit: vi.fn(), cancelVisit: vi.fn(), getMyHours: vi.fn(), saveMyHours: vi.fn(), addTimeOff: vi.fn(), removeTimeOff: vi.fn() }));
const auth = vi.hoisted(() => ({ accountType: "team" }));
vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token", useAuth: () => ({ user: { user_id: "u1", access_token: "token", accountType: auth.accountType } }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock("@/lib/team/appointments", async (original) => ({ ...(await original<object>()), ...mocks }));

const visit: VisitDetail = {
  id: 5, date: "2026-01-07", start: "11:30", end: "12:00", kind: "help", place: "business", staff: "Bella", is_mine: true, owner_name: "Avery", business_name: "Elm Books", status: "booked",
  phone: "7755550142", email: "a@example.com", where: "12 Example St", can_change: true, listing: { id: 7, percent: 60, missing: [{ label: "Main photo", required: true }] }, maybe_a_home: true,
};
const week: AppointmentsWeek = { week: "2026-01-05", this_week: "2026-01-05", visits: [visit], days_off: [{ date: "2026-01-09", name: "Tessa" }], i_take_visits: true, not_taking_visits: ["Caitlyn"] };

beforeEach(() => {
  auth.accountType = "team";
  mocks.getWeek.mockResolvedValue(week);
  mocks.getVisit.mockResolvedValue(visit);
  mocks.getMyHours.mockResolvedValue({ weekly: {}, does_setup: false, zoom_url: null, time_off: [] });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const openVisit = async () => {
  render(<AppointmentsView />);
  fireEvent.click(await screen.findByRole("button", { name: /11:30 AM Bella/ }));
  await screen.findByText(/still missing: Main photo\./);
};

describe("AppointmentsView", () => {
  it("shows the week, who's off, and one visit's details", async () => {
    await openVisit();
    expect(screen.getByText("Day off: Tessa")).toBeTruthy();
    expect(screen.getByText(/Not taking visits yet: Caitlyn/)).toBeTruthy();
    expect(screen.getByText(/Check this address before you go/)).toBeTruthy();
    // Team accounts can't open a business's admin page.
    expect(screen.getByRole("link", { name: "Open listing" }).getAttribute("href")).toBe("/admin/team/listings");
  });

  it("marks a visit as happened, and asks before cancelling", async () => {
    await openVisit();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(mocks.cancelVisit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    fireEvent.click(screen.getByRole("button", { name: "It happened" }));
    await waitFor(() => expect(mocks.markVisitDone).toHaveBeenCalledWith("token", 5));
  });

  it("offers no changes on someone else's visit", async () => {
    mocks.getVisit.mockResolvedValue({ ...visit, can_change: false });
    await openVisit();
    for (const name of ["Move", "Cancel", "It happened"]) expect(screen.queryByRole("button", { name })).toBeNull();
  });

  it("saves the hours you tick, and refuses an end before the start", async () => {
    mocks.saveMyHours.mockImplementation(async (_token, input) => ({ ...input, time_off: [] }));
    render(<AppointmentsView />);
    fireEvent.click(screen.getByRole("button", { name: "My hours" }));
    fireEvent.click(await screen.findByRole("checkbox", { name: "Monday" }));
    fireEvent.change(screen.getByLabelText("Monday, until"), { target: { value: "08:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Save my hours" }));
    await screen.findByText(/Monday: set a start time/);
    fireEvent.change(screen.getByLabelText("Monday, until"), { target: { value: "12:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Save my hours" }));
    await waitFor(() => expect(mocks.saveMyHours).toHaveBeenCalledWith("token", { weekly: { "1": { start: "09:00", end: "12:00" } }, does_setup: false, zoom_url: null }));
  });

  it("warns about visits already booked on a new day off", async () => {
    mocks.addTimeOff.mockResolvedValue({ still_booked: 1 });
    render(<AppointmentsView />);
    fireEvent.click(screen.getByRole("button", { name: "My days off" }));
    fireEvent.change(await screen.findByLabelText("First day off"), { target: { value: "2027-01-05" } });
    fireEvent.click(screen.getByRole("button", { name: "Add time off" }));
    expect(await screen.findByText(/You still have a visit booked/)).toBeTruthy();
  });
});
