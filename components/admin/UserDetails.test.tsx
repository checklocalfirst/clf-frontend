// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { AdminUserDetail } from "@/lib/admin/users";
import UserDetails from "./UserDetails";

afterEach(cleanup);

const base: AdminUserDetail = {
  user_id: "u1",
  first_name: "Ada",
  last_name: "Test",
  email: "admin@example.com",
  phone: "7755550142",
  account_type: "admin",
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};

describe("UserDetails", () => {
  it("formats the phone the way the site does", () => {
    render(<UserDetails user={base} />);
    expect(screen.getByText("(775) 555-0142")).toBeTruthy();
  });

  it("says an admin owns their business, linked to its admin page", () => {
    render(<UserDetails user={{ ...base, businesses: [{ id: 42, name: "QA Admin Owner Supply", slug: "qa" }] }} />);
    const row = screen.getByText("Account type").parentElement!;
    expect(row.querySelector("dd")!.textContent).toBe("Admin · owns QA Admin Owner Supply");
    expect(screen.getByRole("link", { name: "QA Admin Owner Supply" }).getAttribute("href")).toBe("/admin/businesses/42");
  });

  it("names the account type in words when nothing is owned", () => {
    render(<UserDetails user={{ ...base, account_type: "user", phone: null, businesses: [] }} />);
    expect(screen.getByText("Account type").parentElement!.querySelector("dd")!.textContent).toBe("Shopper");
    expect(screen.getByText("—")).toBeTruthy();
  });
});
