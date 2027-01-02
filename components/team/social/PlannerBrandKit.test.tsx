// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import PlannerBrandKit from "./PlannerBrandKit";

const mocks = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => mocks }));
vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));

afterEach(cleanup);

it("copies a color's code, and offers logos that exist", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  render(<PlannerBrandKit month="2026-12" />);

  fireEvent.click(screen.getByRole("button", { name: "Copy Forest green, #2C4A34" }));
  await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("#2C4A34 copied."));
  expect(writeText).toHaveBeenCalledWith("#2C4A34");

  const downloads = screen.getAllByRole("link", { name: /^Download the/ });
  expect(downloads).toHaveLength(2);
  for (const link of downloads) expect(existsSync(`public${link.getAttribute("href")}`)).toBe(true);
});
