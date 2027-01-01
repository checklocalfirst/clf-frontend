// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { sendSurvey } from "@/lib/pilotSurvey/api";
import SurveyForm from "./SurveyForm";

vi.mock("@/lib/pilotSurvey/api", () => ({ sendSurvey: vi.fn() }));
const send = vi.mocked(sendSurvey);

const show = (already_sent = false) =>
  render(<SurveyForm token="10.abc" email="hello@example.com" view={{ business_name: "Temple Yoga", business_slug: "temple-yoga", already_sent }} />);
const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const next = (times: number) => Array.from({ length: times }, () => tap("Next"));

beforeEach(() => {
  window.scrollTo = vi.fn();
  window.sessionStorage.clear();
  send.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);

describe("SurveyForm", () => {
  it("sends what they answered, then thanks them", async () => {
    show();
    tap("Not yet");
    tap("I haven't had time");
    next(3);
    tap("Instagram message");
    tap("Send my feedback");
    expect(await screen.findByRole("heading", { name: "Thank you so much for your feedback!" })).toBeTruthy();
    expect(send).toHaveBeenCalledWith("10.abc", { been: "Not yet", block: ["I haven't had time"], reach: "Instagram message" });
  });

  it("keeps the answers when sending fails, and after a reload", async () => {
    send.mockRejectedValue(new ApiError(0, "We couldn't reach Check Local First."));
    const first = show();
    tap("Not yet");
    next(3);
    tap("Send my feedback");
    expect((await screen.findByRole("alert")).textContent).toContain("Your answers are still here.");
    first.unmount();
    show();
    expect(screen.getByText("Part 4 of 4")).toBeTruthy();
    [1, 2, 3].forEach(() => tap("Back"));
    expect(screen.getByRole("button", { name: "Not yet" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("asks for at least one answer", () => {
    show();
    next(3);
    tap("Send my feedback");
    expect(screen.getByRole("alert").textContent).toBe("Please answer at least one question before you send it.");
    expect(send).not.toHaveBeenCalled();
  });

  it("tells someone who already answered to add only what's new", () => {
    show(true);
    expect(screen.getByText(/already have answers from Temple Yoga/)).toBeTruthy();
  });
});
