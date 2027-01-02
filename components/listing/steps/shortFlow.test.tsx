// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readOwnerListing } from "@/lib/listing/types";
import { WizardContext } from "../wizard/WizardContext";
import AboutQuestions, { describe as describeBusiness, QUESTIONS } from "./AboutQuestions";
import ReviewStep from "./ReviewStep";

const mocks = vi.hoisted(() => ({ updateListing: vi.fn(async () => ({})), submitListing: vi.fn(async () => ({})) }));
vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
vi.mock("@/lib/listing/owner", () => mocks);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  sessionStorage.clear();
});

function inWizard(step: ReactNode, raw: Record<string, unknown> = {}) {
  const finish = vi.fn(async () => {});
  const listing = readOwnerListing({ slug: "nest", status: "pending", phone: "7755550142", email: "june@example.com", ...raw });
  render(
    <WizardContext.Provider value={{ listing, token: "t", step: "about", nextHref: "/next", backHref: null, refresh: async () => {}, finish }}>
      {step}
    </WizardContext.Provider>
  );
  return finish;
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("the three questions", () => {
  it("join into one description, a sentence each, leaving out blanks", () => {
    expect(describeBusiness(QUESTIONS, { offer: "Vintage furniture ", customers: "", different: "I refinish it all!", moreBusiness: "", started: "", favorite: "", outside: "", more: "" })).toBe(
      "Vintage furniture. I refinish it all!"
    );
  });

  it("take a few words in one box of each part, and only stop when a part is empty", async () => {
    const finish = inWizard(<AboutQuestions />);
    press("Continue");
    await screen.findAllByText(/little about your business/);
    await screen.findAllByText(/little about you\./);
    expect(mocks.updateListing).not.toHaveBeenCalled();

    type("Who comes to you?", "Gift hunters");
    type("What do you do when you're not working?", "Hiking");
    expect(screen.getByLabelText("Anything else you want people to know about you? (optional)")).toBeTruthy(); // left blank
    press("Continue");
    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(mocks.updateListing).toHaveBeenCalledWith("t", "nest", { description: "Gift hunters.", about_owner: "Hiking." });
  });

  it("show what's there in one box when they come back to it", () => {
    inWizard(<AboutQuestions />, { description: "Vintage furniture.", about_owner: "I ran out of room." });
    expect((screen.getByLabelText("About your business") as HTMLTextAreaElement).value).toBe("Vintage furniture.");
    expect((screen.getByLabelText("Your story") as HTMLTextAreaElement).value).toBe("I ran out of room.");
    expect(screen.queryByLabelText("Who comes to you?")).toBeNull();
  });
});

describe("submitting", () => {
  const item = (key: string, done: boolean, required = true) => ({ key, label: key, done, required, href: "" });
  const ready = { percent: 80, ready_to_submit: true, items: [item("basics", true), item("photos", true, false)] };

  it("lists only what's missing, and doesn't offer to submit", () => {
    inWizard(<ReviewStep />, {
      billing_status: "awaiting_payment",
      completeness: { percent: 10, ready_to_submit: false, items: [item("basics", false), item("category", true), item("hours", false, false), item("links", false, false)] },
    });
    // The description, the hours and the plan. Links are optional.
    expect(screen.getByRole("heading", { name: "3 things left" })).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Submit my listing" })).toBeNull();
  });

  it("asks for a plan first, and says the listing is saved", () => {
    inWizard(<ReviewStep />, { billing_status: "awaiting_payment", completeness: ready });
    expect(screen.getByRole("link", { name: /^Choose/ }).getAttribute("href")).toBe("/signup?type=business");
    expect(screen.getByText(/Your listing is saved/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Submit my listing" })).toBeNull();
  });

  it("shows which contact details shoppers will see before submitting", async () => {
    inWizard(<ReviewStep />, { billing_status: "active", completeness: ready, show_email: false });
    expect(screen.getByText("(775) 555-0142")).toBeTruthy();
    expect(screen.queryByText(/june@example.com/)).toBeNull();
    press("Submit my listing");
    await screen.findByText(/Thank you for joining Check Local First/);
    expect(mocks.submitListing).toHaveBeenCalledWith("t", "nest");
  });
});
