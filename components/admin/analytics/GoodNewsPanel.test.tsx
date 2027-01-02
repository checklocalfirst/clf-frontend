// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BoardListing } from "@/lib/team/listingsBoard";
import GoodNewsPanel from "./GoodNewsPanel";

const logContact = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token" }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => toast }));
vi.mock("@/lib/team/listingsBoard", async (original) => ({ ...(await original<object>()), logContact }));

const listing = { id: 7, name: "The Nest", slug: "the-nest", views: 40, clicks: 6, live_since: null };
const owner = {
  business_id: 7,
  instagram_url: "https://www.instagram.com/nest",
  contact: { owner_first_name: "Sam", phone: null, email: "sam@example.com" },
} as BoardListing;

afterEach(cleanup);
beforeEach(() => logContact.mockReset().mockResolvedValue({ id: 1 }));

it("sends nothing itself, and saves the edited message only when asked", async () => {
  const onLogged = vi.fn();
  render(<GoodNewsPanel listing={listing} top owner={owner} onLogged={onLogged} />);
  const message = screen.getByLabelText(/Message/, { selector: "textarea" });
  expect((message as HTMLTextAreaElement).value).toContain("Hi Sam!");
  expect(screen.getByRole("link", { name: "Open Their Instagram" })).toHaveProperty("href", owner.instagram_url);
  fireEvent.change(message, { target: { value: "My own words" } });
  expect(logContact).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /I sent it/ }));
  await waitFor(() => expect(onLogged).toHaveBeenCalled());
  expect(logContact).toHaveBeenCalledWith("token", 7, expect.objectContaining({ channel: "instagram", message: "My own words" }));
});

it("opens the email in Gmail, addressed to the business", () => {
  render(<GoodNewsPanel listing={listing} top={false} owner={owner} onLogged={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Email" }));
  const link = screen.getByRole("link", { name: "Open in Gmail" }) as HTMLAnchorElement;
  expect(new URL(link.href).searchParams.get("to")).toBe("sam@example.com");
});

it("offers only the message to copy when how to reach them didn't load", () => {
  render(<GoodNewsPanel listing={listing} top={false} owner={undefined} onLogged={vi.fn()} />);
  expect(screen.getByText(/didn't load/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Copy the Message" })).toBeTruthy();
});
