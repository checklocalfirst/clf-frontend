// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ErrorSummary, { summaryLines } from "./ErrorSummary";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

/** A form field already on the page (errors only ever appear after the form has rendered). */
function fieldOnPage(id: string) {
  const input = document.createElement("input");
  input.id = id;
  document.body.append(input);
}

describe("ErrorSummary", () => {
  it("doesn't repeat the heading as a line (a bad promo code said once)", () => {
    const message = "That code isn't valid. Check it and try again.";
    fieldOnPage("join_coupon_code");
    render(<ErrorSummary title={message} items={[{ key: "coupon_code", message, label: "Promo code", targetId: "join_coupon_code" }]} />);
    expect(screen.getByRole("alert").textContent).toBe(message);
  });

  it("keeps different lines, linked to fields that are on the page", () => {
    fieldOnPage("a");
    render(
      <ErrorSummary
        title="Please check the highlighted fields."
        items={[
          { key: "a", message: "Enter a city.", label: "City", targetId: "a" },
          { key: "b", message: "Enter a ZIP code.", label: "ZIP", targetId: "not-on-page" },
        ]}
      />
    );
    expect(screen.getByRole("link", { name: "City: Enter a city." }).getAttribute("href")).toBe("#a");
    // Not on this page: the message stays, without a link (or label) to nowhere.
    expect(screen.getByText("Enter a ZIP code.").tagName).toBe("LI");
    expect(screen.queryByRole("link", { name: /ZIP/ })).toBeNull();
  });

  it("drops repeated lines", () => {
    const lines = summaryLines(
      "That link or code didn't work. Check the code, or request a new one.",
      [
        { key: "token_hash", message: "That link or code didn't work. Check the code, or request a new one." },
        { key: "x", message: "Something else." },
        { key: "y", message: "Something else." },
      ],
      () => true
    );
    expect(lines.map((line) => line.message)).toEqual(["Something else."]);
  });

  it("keeps the same message for two fields, each with its label", () => {
    fieldOnPage("monday");
    fieldOnPage("tuesday");
    const problem = "Open must be earlier than close.";
    const lines = summaryLines(
      "Please check the highlighted fields.",
      [
        { key: "monday", message: problem, label: "Monday", targetId: "monday" },
        { key: "tuesday", message: problem, label: "Tuesday", targetId: "tuesday" },
      ],
      (id) => document.getElementById(id) !== null
    );
    expect(lines.map((line) => line.label)).toEqual(["Monday", "Tuesday"]);
  });
});
