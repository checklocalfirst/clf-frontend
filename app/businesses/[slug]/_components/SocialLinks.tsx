import TrackedLink from "@/components/TrackedLink";
import type { AnalyticsEventType } from "@/lib/business-dashboard";

const ICONS = {
  instagram: (
    <>
      <rect x="2" y="2" width="12" height="12" rx="3" stroke="white" strokeWidth="1.2" />
      <circle cx="8" cy="8" r="2.5" stroke="white" strokeWidth="1.2" />
      <circle cx="11.5" cy="4.5" r="0.75" fill="white" />
    </>
  ),
  facebook: (
    <path
      d="M10 2H8.5C7.4 2 7 2.9 7 4V6H5V8.5H7V14H9.5V8.5H11.5L12 6H9.5V4.5C9.5 3.9 9.7 3.5 10 3.5H12V2H10Z"
      fill="white"
    />
  ),
  yelp: <path d="M8 1L9.8 5.6L14.5 5.9L10.9 9L12 13.6L8 11.1L4 13.6L5.1 9L1.5 5.9L6.2 5.6L8 1Z" fill="white" />,
};

const NETWORKS: { key: keyof typeof ICONS; label: string; event: AnalyticsEventType }[] = [
  { key: "instagram", label: "Instagram", event: "instagram_click" },
  { key: "facebook", label: "Facebook", event: "facebook_click" },
  { key: "yelp", label: "Yelp", event: "yelp_click" },
];

export const roundIconCls =
  "bg-[#2c4a34] w-[36px] h-[36px] rounded-full flex items-center justify-center hover:bg-[#253022] transition-colors";

/** The round Instagram / Facebook / Yelp buttons, for whichever links the business has. */
export default function SocialLinks({
  slug,
  urls,
}: {
  slug: string;
  urls: { instagram: string | null; facebook: string | null; yelp: string | null };
}) {
  return (
    <>
      {NETWORKS.map(({ key, label, event }) => {
        const href = urls[key];
        if (!href) return null;
        return (
          <TrackedLink
            key={key}
            slug={slug}
            event={event}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            className={roundIconCls}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              {ICONS[key]}
            </svg>
          </TrackedLink>
        );
      })}
    </>
  );
}
