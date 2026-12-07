// @vitest-environment jsdom
// The 404 page uses every face the root layout preloads (see the comment in not-found.tsx):
// Chromium logged "preloaded but not used" warnings for the ones it didn't.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import NotFound from "./not-found";

vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));

afterEach(cleanup);

const classesOf = (text: string) => screen.getByText(text).className.split(/\s+/);

describe("the 404 page", () => {
  it("says what happened and links home", () => {
    render(<NotFound />);
    expect(screen.getByRole("heading", { level: 1, name: "Page Not Found" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Home" }).getAttribute("href")).toBe("/");
  });

  it("uses the mono face, display regular and bold, and body italic", () => {
    render(<NotFound />);
    expect(classesOf("404")).toContain("font-mono");
    expect(classesOf("Page Not Found")).toEqual(expect.arrayContaining(["font-display", "font-bold"]));
    const lede = classesOf("We couldn't find the page you're looking for.");
    expect(lede).toContain("font-display");
    expect(lede).not.toContain("font-bold");
    expect(classesOf("It may have been moved, or the link is incorrect.")).toEqual(expect.arrayContaining(["font-body", "italic"]));
  });
});
