// @vitest-environment jsdom
// /signup's "Log in" link keeps ?next= (QA, Dec 6: it dropped it), and only a path on this site.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import SignupPage from "./page";

vi.mock("next/font/google", () => ({ IBM_Plex_Sans: () => ({ variable: "font" }) }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("./_business/BusinessSignupFlow", () => ({ default: ({ next }: { next: string | null }) => <p>business signup, next {String(next)}</p> }));
vi.mock("./_member/MemberSignup", () => ({ default: ({ next }: { next: string | null }) => <p>member signup, next {String(next)}</p> }));

async function renderAt(params: Record<string, string>) {
  render(await SignupPage({ searchParams: Promise.resolve(params) }));
}

afterEach(cleanup);

describe("/signup", () => {
  it("the Log in link and the form both keep a safe ?next=", async () => {
    await renderAt({ next: "/businesses/juniper-lane" });
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login?next=%2Fbusinesses%2Fjuniper-lane");
    expect(screen.getByText("member signup, next /businesses/juniper-lane")).toBeTruthy();
  });

  it("hands a safe ?next= to the business signup too", async () => {
    await renderAt({ type: "business", next: "/businesses/peavine-plant-co" });
    expect(screen.getByText("business signup, next /businesses/peavine-plant-co")).toBeTruthy();
  });

  it("drops an off-site ?next=", async () => {
    await renderAt({ next: "https://evil.example" });
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login");
    expect(screen.getByText("member signup, next null")).toBeTruthy();
  });
});
