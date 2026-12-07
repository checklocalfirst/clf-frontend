// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import { readOwnerListing, type OwnerListing } from "@/lib/listing/types";
import { WizardContext, type WizardValue } from "../wizard/WizardContext";
import ContactStep from "./ContactStep";
import HoursStep from "./HoursStep";
import LinksStep from "./LinksStep";
import { timelinePatch } from "./TimelineStep";
import WritingStep from "./WritingStep";

// Every step saves through these two calls; the tests check exactly what each one sends.
type Save = (...args: unknown[]) => Promise<object>;
const updateListing = vi.fn<Save>(async () => ({}));
vi.mock("@/lib/listing/owner", () => ({ updateListing: (...args: unknown[]) => updateListing(...args) }));
const updateMyBusinessHours = vi.fn<Save>(async () => ({}));
vi.mock("@/lib/business-dashboard", () => ({
  updateMyBusinessHours: (...args: unknown[]) => updateMyBusinessHours(...args),
}));
const withdrawTextEdit = vi.fn<Save>(async () => ({}));
vi.mock("@/lib/listing/textReview", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/listing/textReview")>()),
  withdrawTextEdit: (...args: unknown[]) => withdrawTextEdit(...args),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  sessionStorage.clear();
});

const listing: OwnerListing = readOwnerListing({
  id: 1,
  slug: "example-goods",
  name: "Example Goods Co.",
  business_tier: "basic",
  description: "Vintage home goods.",
  about_owner: null,
  phone: "7755550142",
  email: "hello@example.com",
  website_url: null,
  instagram_url: null,
  facebook_url: null,
  yelp_url: null,
  hours: null,
  location_types: ["storefront"],
});

function inWizard(step: ReactNode, finish = vi.fn(async () => {}), of: OwnerListing = listing, refresh = vi.fn(async () => {})) {
  const value: WizardValue = {
    listing: of,
    token: "token",
    step: "about",
    nextHref: "/dashboard/listing/next",
    backHref: null,
    refresh,
    finish,
  };
  render(
    <ToastProvider>
      <WizardContext.Provider value={value}>{step}</WizardContext.Provider>
    </ToastProvider>
  );
  return finish;
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const sentPatch = () => updateListing.mock.calls.at(-1)?.[2];

describe("listing wizard steps send only their own fields", () => {
  it("About sends just the description", async () => {
    const finish = inWizard(
      <WritingStep name="description" label="About your business" placeholder="" minLength={120} />
    );
    type("Your answer", "  Vintage home goods and gifts.  ");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => expect(finish).toHaveBeenCalled());
    // (A fourth argument, the request options, is only set by autosave on leaving the page.)
    expect(updateListing.mock.calls.at(-1)?.slice(0, 3)).toEqual(["token", "example-goods", { description: "Vintage home goods and gifts." }]);
  });

  it("Contact sends phone, email, the two switches and the private contact", async () => {
    const finish = inWizard(<ContactStep />);
    type("Business phone", "+1 775 555 0199");
    fireEvent.click(screen.getByRole("switch", { name: "Show phone on listing" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(sentPatch()).toEqual({
      phone: "7755550199",
      email: "hello@example.com",
      private_contact_name: null,
      private_contact_email: null,
      show_phone: false,
      show_email: true,
    });
  });

  it("Contact won't clear the email, and says to hide it instead", async () => {
    inWizard(<ContactStep />);
    type("Business email", "");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findAllByText(/You can hide it below/);
    expect(updateListing).not.toHaveBeenCalled();
  });

  it("Links sends the four links, cleaned", async () => {
    const finish = inWizard(<LinksStep />);
    type("Website", "examplegoods.com");
    type("Instagram", "@examplegoods");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(sentPatch()).toEqual({
      website_url: "https://examplegoods.com",
      instagram_url: "https://www.instagram.com/examplegoods",
      facebook_url: null,
      yelp_url: null,
    });
  });

  it("Hours with the switch off saves only show_hours, and no week", async () => {
    const finish = inWizard(<HoursStep />);
    fireEvent.click(screen.getByRole("switch", { name: "Show hours on listing" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(updateMyBusinessHours).not.toHaveBeenCalled();
    expect(sentPatch()).toEqual({ show_hours: false });
  });

  it("Hours clears a day's problem once that day is changed, and keeps the others", async () => {
    inWizard(<HoursStep />);
    type("Monday closing time", "08:00");
    type("Tuesday closing time", "08:00");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    // Each day's row, and the summary.
    await waitFor(() => expect(screen.getAllByText(/Open must be earlier than close/).length).toBe(4));

    type("Monday closing time", "17:00");
    expect(screen.queryByText("Monday: Open must be earlier than close.")).toBeNull();
    expect(screen.getAllByText(/Open must be earlier than close/).length).toBe(2); // Tuesday's
    expect(screen.getByText("Tuesday: Open must be earlier than close.")).toBeTruthy();
    expect(updateMyBusinessHours).not.toHaveBeenCalled();
  });

  it("Timeline sends the six timeline fields, years as numbers", () => {
    const { patch, fields } = timelinePatch({
      1: { year: "2019", description: "Opened at the Saturday market" },
      2: { year: "", description: "" },
      3: { year: "", description: "" },
    });
    expect(fields).toEqual({});
    expect(patch).toEqual({
      timeline_year_1: 2019,
      timeline_description_1: "Opened at the Saturday market",
      timeline_year_2: null,
      timeline_description_2: null,
      timeline_year_3: null,
      timeline_description_3: null,
    });
    expect(timelinePatch({ 1: { year: "19", description: "x" }, 2: { year: "", description: "y" }, 3: { year: "", description: "" } }).fields).toEqual({
      timeline_year_1: "Enter a year, like 2019.",
      timeline_year_2: "Add the year this happened.",
    });
  });
});

describe("a live listing's words wait for review (PLAN §11)", () => {
  const LIVE = "Vintage home goods.";
  const live = (textEdits: Record<string, unknown>) =>
    readOwnerListing({ ...listing, text_review_required: true, text_edits: textEdits });
  const inReview = { description: { id: 7, field: "description", status: "in_review", value: "Vintage home goods, restored by hand.", submitted_at: "2026-12-05T10:00:00Z", note: null } };
  const about = <WritingStep name="description" label="About your business" placeholder="" />;

  it("starts from the edit in review, and Withdraw puts the live text back", async () => {
    const refresh = vi.fn(async () => {});
    inWizard(about, undefined, live(inReview), refresh);
    expect(screen.getByLabelText("Your answer")).toHaveProperty("value", "Vintage home goods, restored by hand.");
    expect(screen.getByText("In review.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Withdraw my edit" }));
    // It asks first: the new wording is discarded.
    expect(withdrawTextEdit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Withdraw edit" }));

    await waitFor(() => expect(screen.getByLabelText("Your answer")).toHaveProperty("value", LIVE));
    expect(withdrawTextEdit).toHaveBeenCalledWith("token", "example-goods", 7);
    expect(refresh).toHaveBeenCalled();
    expect(updateListing).not.toHaveBeenCalled();
  });

  it("typing the live text back withdraws the edit instead of saving it", async () => {
    const finish = inWizard(about, undefined, live(inReview));
    type("Your answer", ` ${LIVE} `);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(withdrawTextEdit).toHaveBeenCalledWith("token", "example-goods", 7);
    expect(updateListing).not.toHaveBeenCalled();
  });

  it("shows an edit that wasn't published with the note, and starts from the live text", () => {
    inWizard(about, undefined, live({ description: { ...inReview.description, status: "dismissed", note: "Please keep it about the shop." } }));
    expect(screen.getByText("Not published.")).toBeTruthy();
    expect(screen.getByText("Note from our team: Please keep it about the shop.")).toBeTruthy();
    expect(screen.getByLabelText("Your answer")).toHaveProperty("value", LIVE);
    expect(screen.queryByRole("button", { name: "Withdraw my edit" })).toBeNull();
  });

  it("names no person and promises no time", () => {
    inWizard(about, undefined, live(inReview));
    expect(document.body.textContent).not.toMatch(/Tessa|within|hours?\b|days?\b|soon/i);
  });
});

describe("a reload that beats the last autosave to the server", () => {
  const about = <WritingStep name="description" label="About your business" placeholder="" />;
  // What useAutosave keeps in the tab as the page goes away (typed over the saved text).
  const keep = (text: string, base: string) =>
    sessionStorage.setItem("clf_draft:listing:example-goods:description", JSON.stringify({ text, bases: [base] }));

  it("starts from the text this tab kept, and Continue saves it instead of the old text", async () => {
    keep("Vintage home goods, and a repair bench.", "Vintage home goods.");
    const finish = inWizard(about);
    expect(screen.getByLabelText("Your answer")).toHaveProperty("value", "Vintage home goods, and a repair bench.");

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(sentPatch()).toEqual({ description: "Vintage home goods, and a repair bench." });
    expect(sessionStorage.getItem("clf_draft:listing:example-goods:description")).toBeNull();
  });

  it("ignores kept text typed over words that have changed since", () => {
    keep("An old draft.", "Something older.");
    inWizard(about);
    expect(screen.getByLabelText("Your answer")).toHaveProperty("value", "Vintage home goods.");
    expect(sessionStorage.getItem("clf_draft:listing:example-goods:description")).toBeNull();
  });
});
