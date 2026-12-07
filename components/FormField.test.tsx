// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { normalizeEmail } from "@/lib/normalize";
import FormField from "./FormField";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function EmailField() {
  const [email, setEmail] = useState("");
  return (
    <>
      <FormField
        label="Email"
        id="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        normalize={normalizeEmail}
        onNormalize={setEmail}
      />
      <button type="button">Continue</button>
    </>
  );
}

const ERROR = /valid email/i;

/** Types a bad email and returns the box. */
function badEmail() {
  render(<EmailField />);
  const box = screen.getByLabelText("Email");
  fireEvent.change(box, { target: { value: "someone@example" } });
  return box;
}

const afterClickHandlers = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

describe("FormField: problems found on blur", () => {
  it("shows the problem as soon as the field is left with the keyboard", () => {
    fireEvent.blur(badEmail());
    expect(screen.getByText(ERROR)).toBeTruthy();
  });

  it("with a mouse, waits for the click, so the error can't move the button mid-press", async () => {
    const box = badEmail();
    const button = screen.getByRole("button", { name: "Continue" });
    fireEvent.pointerDown(button);
    fireEvent.blur(box); // focus moves on mousedown
    fireEvent.pointerUp(button);
    expect(screen.queryByText(ERROR)).toBeNull();
    fireEvent.click(button);
    await afterClickHandlers();
    expect(screen.getByText(ERROR)).toBeTruthy();
  });

  it("with a finger, still waits: the field loses focus after the finger lifts, just before the click", async () => {
    const box = badEmail();
    const button = screen.getByRole("button", { name: "Continue" });
    fireEvent.pointerDown(button);
    fireEvent.pointerUp(button);
    fireEvent.blur(box);
    expect(screen.queryByText(ERROR)).toBeNull();
    fireEvent.click(button);
    await afterClickHandlers();
    expect(screen.getByText(ERROR)).toBeTruthy();
  });

  it("shows it anyway when the press ends without a click", async () => {
    vi.useFakeTimers();
    const box = badEmail();
    fireEvent.pointerDown(document.body);
    fireEvent.blur(box);
    fireEvent.pointerUp(document.body);
    expect(screen.queryByText(ERROR)).toBeNull();
    await act(async () => vi.advanceTimersByTime(1100));
    expect(screen.getByText(ERROR)).toBeTruthy();
  });
});
