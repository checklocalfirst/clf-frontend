// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import NotFound from "./not-found";

vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));

afterEach(cleanup);

describe("the 404 page", () => {
  it("says what happened and links home", () => {
    render(<NotFound />);
    expect(screen.getByRole("heading", { level: 1, name: "Page Not Found" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Home" }).getAttribute("href")).toBe("/");
  });
});
