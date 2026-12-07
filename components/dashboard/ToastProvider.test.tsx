// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { ToastProvider, useToast } from "./ToastProvider";

afterEach(cleanup);

function Buttons() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast.success("Saved.")}>ok</button>
      <button onClick={() => toast.error("Couldn't save. Try again.")}>fail</button>
    </>
  );
}

describe("ToastProvider", () => {
  const region = (politeness: "polite" | "assertive") => document.querySelector(`[aria-live='${politeness}']`);

  it("keeps both live regions on the page before any toast, so screen readers hear the first one", () => {
    render(<ToastProvider><Buttons /></ToastProvider>);
    expect(region("polite")?.textContent).toBe("");
    expect(region("assertive")?.textContent).toBe("");
    // Empty regions add no status/alert roles for anything else on the page to trip over.
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("announces successes politely and errors at once", () => {
    render(<ToastProvider><Buttons /></ToastProvider>);
    act(() => screen.getByText("ok").click());
    act(() => screen.getByText("fail").click());
    expect(region("polite")?.textContent).toBe("Saved.");
    expect(region("assertive")?.textContent).toBe("Couldn't save. Try again.");
  });
});
