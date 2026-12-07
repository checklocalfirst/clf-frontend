// @vitest-environment jsdom
import { useRef, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useModalFocus } from "./useModalFocus";

afterEach(cleanup);

function Page() {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useModalFocus(panel, { open, onClose: () => setOpen(false) });
  return (
    <>
      <button onClick={() => setOpen(true)}>Open menu</button>
      <a href="#behind">Behind</a>
      {open && (
        <div ref={panel} role="dialog" aria-modal="true" aria-label="Menu">
          <button onClick={() => setOpen(false)}>Close</button>
          <a href="#home">Home</a>
          <a href="#about">About</a>
        </div>
      )}
    </>
  );
}

function openMenu() {
  const opener = screen.getByRole("button", { name: "Open menu" });
  opener.focus();
  fireEvent.click(opener);
  return opener;
}

describe("useModalFocus", () => {
  it("moves focus into the dialog when it opens", () => {
    render(<Page />);
    openMenu();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
  });

  it("keeps Tab and Shift+Tab inside the dialog", () => {
    render(<Page />);
    openMenu();
    const close = screen.getByRole("button", { name: "Close" });
    const about = screen.getByRole("link", { name: "About" });

    about.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(close);

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(about);
  });

  it("brings focus back in when it has strayed behind the dialog", () => {
    render(<Page />);
    openMenu();
    screen.getByRole("link", { name: "Behind" }).focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
  });

  it("closes on Escape and returns focus to the button that opened it", () => {
    render(<Page />);
    const opener = openMenu();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("returns focus to the opener however it closes", () => {
    render(<Page />);
    const opener = openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(document.activeElement).toBe(opener);
  });
});
