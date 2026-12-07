// @vitest-environment jsdom
/**
 * Photo URLs come from the database, and older rows may point at hosts next.config.ts no
 * longer lets through the image optimiser (it answers those with a 400: a broken image).
 * Every component that shows a business photo must show such a URL as it is instead.
 * NEXT_PUBLIC_SUPABASE_URL is https://example.supabase.co in tests (vitest.config.mts).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import HeroPhoto from "@/app/businesses/[slug]/_components/HeroPhoto";
import OwnerSection from "@/app/businesses/[slug]/_components/OwnerSection";
import TimelineSection from "@/app/businesses/[slug]/_components/TimelineSection";
import PhotoThumb from "./PhotoThumb";
import StoredPhoto from "./StoredPhoto";

afterEach(cleanup);

const OURS = "https://example.supabase.co/storage/v1/object/public/business-photos/9/a.jpg";
const LEGACY = [
  "https://www.figma.com/api/mcp/asset/0b6f5c1e-placeholder",
  "https://old-project.supabase.co/storage/v1/object/public/business-photos/9/a.jpg",
  "http://localhost:3011/people.JPG",
];

const optimised = (src: string | null) => !!src && src.startsWith("/_next/image?");
const srcsOf = (container: HTMLElement) => [...container.querySelectorAll("img")].map((img) => img.getAttribute("src"));

describe("photos from the database on any host", () => {
  it("optimises our own public photos", () => {
    const { container } = render(
      <div>
        <StoredPhoto photo={{ url: OURS, blur_data_url: null }} alt="Card" sizes="100px" />
        <OwnerSection bio="Short bio." photoUrl={OURS} firstName="Ada" businessName="Juniper Lane" />
        <TimelineSection entries={[{ year: "2020", description: "Opened.", photoUrl: OURS }]} visitHref={null} businessName="Juniper Lane" />
        <PhotoThumb src={OURS} alt="Thumb" sizes="100px" />
      </div>
    );
    for (const src of srcsOf(container)) expect(optimised(src)).toBe(true);
  });

  it.each(LEGACY)("shows %s as it is in every photo component", (url) => {
    const { container } = render(
      <div>
        <StoredPhoto photo={{ url, blur_data_url: null }} alt="Card" sizes="100px" />
        <HeroPhoto name="Juniper Lane" photo={{ url, width: 1000, height: 1000, blur_data_url: null }} pilot={false} listing={{ has_photos_in_review: false }} />
        <OwnerSection bio="Short bio." photoUrl={url} firstName="Ada" businessName="Juniper Lane" />
        <TimelineSection entries={[{ year: "2020", description: "Opened.", photoUrl: url }]} visitHref={null} businessName="Juniper Lane" />
        <PhotoThumb src={url} alt="Thumb" sizes="100px" />
      </div>
    );
    const srcs = srcsOf(container);
    // Card, hero (+ its blurred backdrop), owner (desktop + phone), timeline (desktop + phone), thumb.
    expect(srcs.length).toBeGreaterThanOrEqual(8);
    for (const src of srcs) expect(src).toBe(url);
    expect(screen.getByAltText("Photo of Juniper Lane").getAttribute("src")).toBe(url);
  });
});
