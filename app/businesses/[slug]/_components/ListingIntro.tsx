import Link from "next/link";
import BusinessHoursButton from "@/components/BusinessHoursButton";
import FavoriteButton from "@/components/FavoriteButton";
import TrackedLink from "@/components/TrackedLink";
import type { ReactNode } from "react";
import type { CardPhoto } from "@/lib/directory";
import type { PublicDetails, PublicListing } from "@/lib/listing/public";
import FindUsAt from "./FindUsAt";
import ListingLogo from "./ListingLogo";
import SocialLinks from "./SocialLinks";

const backCls = "font-body text-[20px] text-[rgba(66,57,38,0.8)] hover:opacity-70 transition-opacity";
const placeCls = "font-body text-[20px] text-[rgba(66,57,38,0.8)]";
const hoursCls = "font-body text-[16px] text-[#2c4a34] underline hover:opacity-70 transition-opacity cursor-pointer";
const favoriteCls =
  "flex-shrink-0 bg-[#2c4a34] w-[36px] h-[36px] rounded-full flex items-center justify-center hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60";

export interface IntroProps {
  listing: PublicListing;
  details: PublicDetails;
  /** Google Maps search for the street address; null when there's none to show. */
  mapsUrl: string | null;
}

/**
 * Where to find the business: its address label, then the street address as a map link,
 * or the neighborhood and city when the address is hidden, or "Online" for online-only
 * businesses. Then the hours button, when the owner shows hours.
 */
function PlaceInfo({ listing, details, mapsUrl, className, centered = false }: IntroProps & { className?: string; centered?: boolean }) {
  const label = listing.address_label?.trim();
  return (
    <div className={`flex flex-col gap-[4px] ${centered ? "items-center text-center" : ""} ${className ?? ""}`}>
      {label && <p className="font-body font-semibold text-[16px] md:text-[18px] text-[#423926] max-w-[500px]">{label}</p>}
      {mapsUrl && details.streetAddress ? (
        <TrackedLink
          slug={listing.slug}
          event="address_click"
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`block max-w-[500px] hover:opacity-70 transition-opacity ${placeCls}`}
        >
          {details.streetAddress}
        </TrackedLink>
      ) : (
        details.placeLine && <p className={`max-w-[500px] ${placeCls}`}>{details.placeLine}</p>
      )}
      {details.hours && (
        <BusinessHoursButton hours={details.hours} businessName={listing.name} className={`${centered ? "self-center" : "self-start"} mt-[4px] ${hoursCls}`} />
      )}
    </div>
  );
}

function CallButton({ slug, phone, className }: { slug: string; phone: string; className: string }) {
  return (
    <TrackedLink slug={slug} event="call_click" href={`tel:+1${phone}`} className={className}>
      Call Now
    </TrackedLink>
  );
}

/** Shown when the owner shows their email ("Show email on listing"). */
function EmailButton({ slug, email, className }: { slug: string; email: string; className: string }) {
  return (
    <TrackedLink slug={slug} event="email_click" href={`mailto:${email}`} title={email} className={className}>
      Email
    </TrackedLink>
  );
}

function WebsiteButton({ slug, href, className }: { slug: string; href: string; className: string }) {
  return (
    <TrackedLink slug={slug} event="website_click" href={href} target="_blank" rel="noopener noreferrer" className={className}>
      <span className="font-display font-bold text-[16px] text-white">VISIT WEBSITE</span>
    </TrackedLink>
  );
}

const socialUrls = (l: PublicListing) => ({ instagram: l.instagram_url, facebook: l.facebook_url, yelp: l.yelp_url });

/** The desktop Call, Email and Website buttons, in a row or stacked full width. */
function DesktopContact({ listing, details, stacked }: IntroProps & { stacked: boolean }) {
  // Stacked, beside a tall hero photo, they're larger and fill the column.
  const pill = stacked ? "flex items-center justify-center w-full py-[22px] text-[24px]" : "px-[28px] py-[13px] text-[20px]";
  const outline = stacked ? "flex items-center justify-center w-full py-[20px] text-[24px]" : "px-[26px] py-[11px] text-[20px]";
  return (
    <>
      {details.phone && (
        <CallButton
          slug={listing.slug}
          phone={details.phone}
          className={`bg-[#423926] text-[#f3f5e7] font-display font-bold tracking-[1px] rounded-full whitespace-nowrap hover:bg-[#2c4a34] transition-colors ${pill}`}
        />
      )}
      {details.email && (
        <EmailButton
          slug={listing.slug}
          email={details.email}
          className={`border-2 border-[#423926] text-[#423926] font-display font-bold tracking-[1px] rounded-full whitespace-nowrap hover:bg-[#423926] hover:text-[#f3f5e7] transition-colors ${outline}`}
        />
      )}
      {listing.website_url && (
        <WebsiteButton
          slug={listing.slug}
          href={listing.website_url}
          className={`relative bg-terracotta-ink rounded-[8px] flex items-center justify-center px-[24px] hover:bg-terracotta-hover transition-colors overflow-hidden ${stacked ? "w-full h-[76px]" : "h-[52px] w-[199px]"}`}
        />
      )}
    </>
  );
}

/**
 * On a computer, beside a tall hero photo: the buttons first, from the top of the photo,
 * then where to find the business and the hours, then the shops that carry it ("Find us at"), then save and social links, all centered under
 * the buttons. HeroPhoto
 * places it; phones never show it (they keep ListingIntro's stacked layout above the photo).
 */
export function IntroBeside(props: IntroProps) {
  const { listing } = props;
  return (
    <div className="flex flex-col gap-[40px]" data-intro-beside="">
      <div className="flex flex-col gap-[20px]">
        <DesktopContact {...props} stacked />
      </div>
      <PlaceInfo {...props} centered />
      <FindUsAt stockists={listing.stockists ?? []} hasStorefront={!!props.details.streetAddress} centered />
      <div className="flex items-center justify-center gap-[12px]">
        <FavoriteButton businessId={listing.id} slug={listing.slug} className={favoriteCls} />
        <SocialLinks slug={listing.slug} urls={socialUrls(listing)} />
      </div>
    </div>
  );
}

/**
 * The top of the listing: name, where to find it, and the ways to get in touch. Phones get
 * a stacked layout and desktops a row; both are rendered and CSS shows one, as before.
 * Call Now and Email only appear when the owner shows their phone and email.
 *
 * `beside`: the hero photo is tall, so on a computer only the name is here and the rest
 * goes beside the photo (IntroBeside).
 *
 * `logo`: on a computer the logo and name get the full width and everything else goes on a
 * row below. Sharing one row, the logo squeezed longer names under the buttons.
 */
export default function ListingIntro({
  beside = false,
  logo: photo = null,
  logoSlot,
  ...props
}: IntroProps & {
  beside?: boolean;
  logo?: CardPhoto | null;
  /** While adding photos: what goes in the logo's place instead (EditableListing). */
  logoSlot?: (where: "computer" | "phone") => ReactNode;
}) {
  const logo = !!(photo || logoSlot);
  const drawLogo = (where: "computer" | "phone", size: string) =>
    logoSlot ? <div className={`relative z-20 flex-shrink-0 ${size}`}>{logoSlot(where)}</div> : photo && <ListingLogo logo={photo} className={size} />;
  // Room for the box under a logo that's there (PhotoSlot).
  const underLogo = logoSlot ? "has-[[data-filled]]:mb-[calc(100px*var(--ui,1))]" : "";
  const { listing } = props;
  const hasSocial = !!(listing.instagram_url || listing.facebook_url || listing.yelp_url);
  const details = props.details;

  const name = (
    <>
      <Link href="/search" className={`whitespace-nowrap ${backCls}`}>
        ← All Businesses
      </Link>
      <div className={`flex items-center gap-[24px] ${underLogo}`}>
        {drawLogo("computer", logoSlot ? "h-[148px] w-[148px]" : "h-[112px] w-[112px]")}
        <h1 className="min-w-0 font-display font-bold text-[64px] text-[#423926] tracking-[-0.32px] leading-none">
          {listing.name.toUpperCase()}
        </h1>
      </div>
    </>
  );
  const place = (
    <>
      <PlaceInfo {...props} />
      <FindUsAt stockists={listing.stockists ?? []} hasStorefront={!!details.streetAddress} className="mt-[12px]" />
    </>
  );
  const contact = (
    <div className={`flex items-center gap-[16px] ${logo ? "flex-wrap" : "flex-shrink-0"}`}>
      <DesktopContact {...props} stacked={false} />
      <div className="flex items-center gap-[12px]">
        <FavoriteButton businessId={listing.id} slug={listing.slug} className={favoriteCls} />
        <SocialLinks slug={listing.slug} urls={socialUrls(listing)} />
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      {beside ? (
        <div className="hidden md:flex flex-col gap-[10px] bg-[#faf6e9] px-[64px] pt-[48px] pb-[32px]">{name}</div>
      ) : (
        <div
          className={`hidden md:flex justify-between bg-[#faf6e9] px-[64px] pt-[48px] pb-[32px] ${logo ? "flex-col gap-[24px]" : "items-center min-h-[275px] gap-[32px]"}`}
        >
          <div className="flex flex-col gap-[10px] min-w-0">
            {name}
            {!logo && place}
          </div>
          {logo ? (
            <div className="flex flex-wrap items-center justify-between gap-x-[32px] gap-y-[20px]">
              <div className="flex flex-col">{place}</div>
              {contact}
            </div>
          ) : (
            contact
          )}
        </div>
      )}

      {/* Phone */}
      <div className="md:hidden bg-[#faf6e9] px-[16px]">
        <div className="flex items-start justify-between gap-[12px] mt-[24px]">
          <Link href="/search" className={backCls}>
            ← All Businesses
          </Link>
          <FavoriteButton businessId={listing.id} slug={listing.slug} className={favoriteCls} />
        </div>
        <div className={`mt-[12px] flex items-center gap-[12px] ${underLogo}`}>
          {drawLogo("phone", logoSlot ? "h-[112px] w-[112px]" : "h-[72px] w-[72px]")}
          <h1 className="min-w-0 font-display font-bold text-[30px] text-[#423926] tracking-[-0.15px] leading-tight">
            {listing.name.toUpperCase()}
          </h1>
        </div>
        <PlaceInfo {...props} className="mt-[16px]" />
        <FindUsAt stockists={listing.stockists ?? []} hasStorefront={!!details.streetAddress} className="mt-[16px]" />
        {details.phone && (
          <CallButton
            slug={listing.slug}
            phone={details.phone}
            className="flex items-center justify-center w-full bg-[#423926] text-[#f3f5e7] font-display font-bold text-[20px] tracking-[1px] py-[13px] rounded-full mt-[24px] hover:bg-[#2c4a34] transition-colors"
          />
        )}
        {details.email && (
          <EmailButton
            slug={listing.slug}
            email={details.email}
            className={`flex items-center justify-center w-full border-2 border-[#423926] text-[#423926] font-display font-bold text-[20px] tracking-[1px] py-[11px] rounded-full ${details.phone ? "mt-[12px]" : "mt-[24px]"} hover:bg-[#423926] hover:text-[#f3f5e7] transition-colors`}
          />
        )}
        {listing.website_url && (
          <WebsiteButton
            slug={listing.slug}
            href={listing.website_url}
            className="relative flex items-center justify-center w-full bg-terracotta-ink h-[52px] rounded-[8px] mt-[16px] px-[24px] hover:bg-terracotta-hover transition-colors"
          />
        )}
        {hasSocial && (
          <div className="flex items-center gap-[12px] mt-[16px]">
            <SocialLinks slug={listing.slug} urls={socialUrls(listing)} />
          </div>
        )}
      </div>
    </>
  );
}
