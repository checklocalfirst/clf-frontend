// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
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

function inWizard(step: ReactNode, finish = vi.fn(async () => {})) {
  const value: WizardValue = {
    listing,
    token: "token",
    step: "about",
    nextHref: "/dashboard/listing/next",
    backHref: null,
    refresh: vi.fn(async () => {}),
    finish,
  };
  render(<WizardContext.Provider value={value}>{step}</WizardContext.Provider>);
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
    expect(updateListing).toHaveBeenLastCalledWith("token", "example-goods", { description: "Vintage home goods and gifts." });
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
