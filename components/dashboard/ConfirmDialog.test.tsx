// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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

/** A list whose Delete removes the item, and a status picker whose chosen button is disabled. */
function Page() {
  const confirm = useConfirm();
  const [photos, setPhotos] = useState(["Front", "Counter"]);
  const [status, setStatus] = useState("pending");
  return (
    <main>
      <h1>Juniper Lane</h1>
      <section>
        <h2>Status</h2>
        {["pending", "approved"].map((s) => (
          <button
            key={s}
            type="button"
            disabled={status === s}
            onClick={() => confirm.ask({ title: `Set ${s}?`, body: "Really.", onConfirm: async () => setStatus(s) })}
          >
            {s}
          </button>
        ))}
      </section>
      <section>
        <h2>Photos</h2>
        <ul>
          {photos.map((photo) => (
            <li key={photo}>
              <button
                type="button"
                onClick={() =>
                  confirm.ask({ title: "Delete?", body: "Really.", onConfirm: async () => setPhotos((p) => p.filter((x) => x !== photo)) })
                }
              >
                Delete {photo}
              </button>
            </li>
          ))}
        </ul>
      </section>
      {confirm.dialog}
    </main>
  );
}

describe("useConfirm: focus after confirming", () => {
  async function confirmFrom(name: string) {
    render(
      <ToastProvider>
        <Page />
      </ToastProvider>
    );
    const trigger = screen.getByRole("button", { name });
    trigger.focus();
    fireEvent.click(trigger);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  }

  it("goes to the nearest heading when the action removed the button (a deleted photo)", async () => {
    await confirmFrom("Delete Front");
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Photos" }));
  });

  it("goes to the nearest heading when the action switched the button off (the status just chosen)", async () => {
    await confirmFrom("approved");
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Status" }));
  });
});
