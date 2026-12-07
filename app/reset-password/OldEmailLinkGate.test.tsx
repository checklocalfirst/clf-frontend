// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import OldEmailLinkGate from "./OldEmailLinkGate";
import { takeEmailForNewLink } from "./password";

const token = (payload: object) => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  window.sessionStorage.clear();
});

const renderAt = (url: string) => {
  window.history.replaceState(null, "", url);
  render(
    <OldEmailLinkGate>
      <p>The reset form</p>
    </OldEmailLinkGate>
  );
};

describe("OldEmailLinkGate", () => {
  it("shows the reset form for today's links", () => {
    renderAt("/reset-password?token_hash=pkce_abc");
    expect(screen.getByText("The reset form")).toBeTruthy();
  });

  it("says an old email's link is old, clears it from the address bar and offers a new one for that email", async () => {
    renderAt(`/reset-password#access_token=${token({ email: "owner@example.com" })}&type=recovery`);
    expect(await screen.findByRole("heading", { name: "This link is from an older email" })).toBeTruthy();
    expect(screen.queryByText("The reset form")).toBeNull();
    expect(window.location.hash).toBe("");
    expect(window.location.pathname).toBe("/reset-password");

    const link = screen.getByRole("link", { name: "Request a new link" });
    expect(link.getAttribute("href")).toBe("/forgot-password"); // never the email in a URL
    fireEvent.click(link);
    expect(takeEmailForNewLink()).toBe("owner@example.com");
    expect(takeEmailForNewLink()).toBe(""); // handed over once
  });

  it("handles an old link that had already expired", async () => {
    renderAt("/reset-password#error=access_denied&error_code=otp_expired");
    expect(await screen.findByRole("heading", { name: "This link is from an older email" })).toBeTruthy();
    expect(window.location.hash).toBe("");
  });
});
