// @vitest-environment jsdom
import { useRef, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useDropdownDismiss } from "./useDropdownDismiss";

afterEach(cleanup);

function Nav() {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useDropdownDismiss(wrapper, { open, onClose: () => setOpen(false), trigger: button });
  return (
    <>
      <div ref={wrapper}>
        <button ref={button} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          Membership
        </button>
        {open && (
          <div>
            <a href="#locals">Locals</a>
            <a href="#businesses">Businesses</a>
          </div>
        )}
      </div>
      <a href="#next">Next link</a>
    </>
  );
}

function openDropdown() {
  const button = screen.getByRole("button", { name: "Membership" });
  button.focus();
  fireEvent.click(button);
  return button;
}

describe("useDropdownDismiss", () => {
  it("closes on Escape and puts focus back on its button", () => {
    render(<Nav />);
    const button = openDropdown();
    screen.getByRole("link", { name: "Locals" }).focus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("link", { name: "Locals" })).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("closes when keyboard focus moves outside it", () => {
    render(<Nav />);
    openDropdown();
    const last = screen.getByRole("link", { name: "Businesses" });
    const outside = screen.getByRole("link", { name: "Next link" });
    fireEvent.focusOut(last, { relatedTarget: outside });
    expect(screen.queryByRole("link", { name: "Locals" })).toBeNull();
  });

  it("stays open while focus moves within it, or leaves for nowhere", () => {
    render(<Nav />);
    const button = openDropdown();
    fireEvent.focusOut(button, { relatedTarget: screen.getByRole("link", { name: "Locals" }) });
    fireEvent.focusOut(button, { relatedTarget: null });
    expect(screen.getByRole("link", { name: "Locals" })).toBeTruthy();
  });

  it("closes on a click outside, but not on one inside", () => {
    render(<Nav />);
    openDropdown();
    fireEvent.mouseDown(screen.getByRole("link", { name: "Locals" }));
    expect(screen.getByRole("link", { name: "Locals" })).toBeTruthy();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("link", { name: "Locals" })).toBeNull();
  });
});
