// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import SurveyResultsView from "./SurveyResultsView";

const mocks = vi.hoisted(() => ({ refetch: vi.fn(), previewOutreach: vi.fn(), sendOutreach: vi.fn() }));
const business = (id: number, name: string) => ({ id, name, slug: `b-${id}`, token: `${id}.signed` });
const RESULTS = {
  responses: [],
  waiting: [business(20, "Live Lamps"), business(21, "Live Looms"), business(30, "Photography By Izabella"), business(7, "The Nest")],
};

vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
vi.mock("@/lib/auth", () => ({ useToken: () => "admin-token" }));
vi.mock("@/lib/useApiResource", () => ({ useApiResource: () => ({ data: RESULTS, error: null, refetch: mocks.refetch }) }));
vi.mock("@/components/admin/PremiumMark", () => ({ default: () => null }));
vi.mock("@/lib/admin/outreach", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/outreach")>()),
  previewOutreach: mocks.previewOutreach,
  sendOutreach: mocks.sendOutreach,
}));

afterEach(cleanup);

describe("SurveyResultsView: sending the feedback email", () => {
  it("starts with nobody ticked, and Select all leaves out our own two listings", async () => {
    mocks.previewOutreach.mockResolvedValue({ count: 2, skipped: [], sample: null });
    mocks.sendOutreach.mockResolvedValue({ sent: 2, skipped: 0, failed: 0, skips: [], failures: [] });
    render(
      <ToastProvider>
        <SurveyResultsView />
      </ToastProvider>,
    );
    expect(screen.getByRole("button", { name: "Preview email to 0 businesses", hidden: true })).toHaveProperty("disabled", true);

    fireEvent.click(screen.getByLabelText("Select all (2)"));
    expect(screen.getByLabelText("Email The Nest")).toHaveProperty("checked", false);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Preview email to 2 businesses", hidden: true }));
    });
    const audience = { kind: "pilot_survey", business_ids: [20, 21] };
    expect(mocks.previewOutreach).toHaveBeenCalledWith("admin-token", audience);
    expect(mocks.sendOutreach).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText(/I've checked this email/));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send to 2", hidden: true }));
    });
    expect(mocks.sendOutreach).toHaveBeenCalledWith("admin-token", audience);
    expect(mocks.refetch).toHaveBeenCalled();
  });
});
