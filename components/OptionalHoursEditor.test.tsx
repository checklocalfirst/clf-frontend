// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BLANK_HOURS, DEFAULT_HOURS } from "@/lib/hours";
import OptionalHoursEditor from "./OptionalHoursEditor";

afterEach(cleanup);

describe("OptionalHoursEditor", () => {
  it("says when there are no hours, and shows no made-up times", () => {
    render(<OptionalHoursEditor value={null} onChange={vi.fn()} removable />);
    expect(screen.getByText(/No hours set/)).toBeTruthy();
    expect(screen.queryByLabelText("Monday opening time")).toBeNull();
  });

  it("starts a blank week on Add hours, never 9 to 5", () => {
    const onChange = vi.fn();
    render(<OptionalHoursEditor value={null} onChange={onChange} removable />);
    fireEvent.click(screen.getByRole("button", { name: "Add hours" }));
    expect(onChange).toHaveBeenCalledWith(BLANK_HOURS);
  });

  it("shows blank times for a blank week, and can back out to no hours", () => {
    const onChange = vi.fn();
    render(<OptionalHoursEditor value={BLANK_HOURS} onChange={onChange} removable />);
    expect((screen.getByLabelText("Monday opening time") as HTMLInputElement).value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Don't add hours" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("edits saved hours as they are, with no way to clear them", () => {
    render(<OptionalHoursEditor value={DEFAULT_HOURS} onChange={vi.fn()} />);
    expect((screen.getByLabelText("Monday opening time") as HTMLInputElement).value).toBe("09:00");
    expect(screen.queryByRole("button", { name: "Don't add hours" })).toBeNull();
  });
});
