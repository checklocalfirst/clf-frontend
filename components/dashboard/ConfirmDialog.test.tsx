// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ConfirmDialog, { useConfirm } from "./ConfirmDialog";
import { ToastProvider } from "./ToastProvider";

afterEach(cleanup);

function renderDialog(overrides: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
  const onCancel = vi.fn();
  const onConfirm = vi.fn();
  render(
    <ConfirmDialog
      open
      title="Delete this photo?"
      body="It comes off your listing."
      confirmLabel="Delete"
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...overrides}
    />
  );
  return { onCancel, onConfirm };
}

describe("ConfirmDialog", () => {
  it("is a named, described modal dialog", () => {
    renderDialog();
    const dialog = screen.getByRole("dialog", { name: "Delete this photo?" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(document.getElementById(dialog.getAttribute("aria-describedby")!)?.textContent).toBe(
      "It comes off your listing."
    );
  });

  it("starts on Cancel and closes on Escape", () => {
    const { onCancel } = renderDialog();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("ignores Escape while the action is running", () => {
    const { onCancel } = renderDialog({ loading: true });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("keeps Tab inside the dialog, both ways", () => {
    renderDialog();
    const cancel = screen.getByRole("button", { name: "Cancel" });
    const confirm = screen.getByRole("button", { name: "Delete" });

    confirm.focus();
    fireEvent.keyDown(confirm, { key: "Tab" });
    expect(document.activeElement).toBe(cancel);

    fireEvent.keyDown(cancel, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(confirm);

    // Focus that has slipped behind the backdrop is brought back in.
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(document.body, { key: "Tab" });
    expect(document.activeElement).toBe(cancel);
  });
});

function Opener({ onConfirm }: { onConfirm: () => void }) {
  const confirm = useConfirm();
  return (
    <>
      <button type="button" onClick={() => confirm.ask({ title: "Sure?", body: "Really.", onConfirm })}>
        Open
      </button>
      {confirm.dialog}
    </>
  );
}

describe("useConfirm", () => {
  it("gives focus back to the button that opened it", () => {
    render(
      <ToastProvider>
        <Opener onConfirm={vi.fn()} />
      </ToastProvider>
    );
    const opener = screen.getByRole("button", { name: "Open" });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog", { name: "Sure?" })).toBeTruthy();

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
});
