"use client";

import Image from "next/image";
import Link from "next/link";
import Banner from "@/components/admin/look/Banner";
import { bannerText, lookText, lookTitle, whiteCard } from "@/components/admin/look/styles";
import { useToast } from "@/components/dashboard/ToastProvider";
import { satisfy } from "@/lib/scriptFont";
import { todayInReno } from "@/lib/team/socialPlanner";
import { linkClass, PLANNER_PATH, PlannerHeader, plannerHref } from "./shared";

const LOGOS = [
  { name: "Round badge", file: "/clfblacklogo.png", width: 1032, height: 938, background: "#faf6e9", use: "The main logo. Works on light backgrounds and on photos." },
  { name: "Cream lettering", file: "/clfheadlogo.png", width: 1010, height: 712, background: "#2c4a34", use: "For dark backgrounds only, like forest green." },
];

// The website's own colors (app/globals.css).
const COLORS = [
  { name: "Forest green", hex: "#2C4A34", use: "Main brand color, headings, buttons" },
  { name: "Warm cream", hex: "#FAF6E9", use: "The background of everything, and text on green" },
  { name: "Cream", hex: "#FAF8F5", use: "Text on terracotta" },
  { name: "Sage", hex: "#9CA889", use: "Soft accents, backgrounds" },
  { name: "Tan", hex: "#B7A78C", use: "Accents and borders, not small text" },
  { name: "Terracotta", hex: "#A8552F", use: "A pop of color, “new” labels" },
  { name: "Dark brown", hex: "#423926", use: "Text on light backgrounds, dark panels" },
];

const PAIRS = [
  { text: "#FAF6E9", background: "#2C4A34", label: "Warm cream on forest green" },
  { text: "#2C4A34", background: "#FAF6E9", label: "Forest green on warm cream" },
  { text: "#423926", background: "#FAF8F5", label: "Dark brown on cream" },
  { text: "#FAF8F5", background: "#A8552F", label: "Cream on terracotta" },
];

const FONTS = [
  { name: "IBM Plex Sans", weight: "Bold for headlines, regular for the rest", use: "Almost everything. It's easy to read, so keep it big", className: "font-display font-bold", href: "https://fonts.google.com/specimen/IBM+Plex+Sans" },
  { name: "IBM Plex Mono", weight: "Regular", use: "A small accent, like a category label. Never a headline or a sentence", className: "font-mono", href: "https://fonts.google.com/specimen/IBM+Plex+Mono" },
  { name: "Satisfy", weight: "Regular", use: "One short line that should feel warm, like \"Let's not do that again.\" Keep it big, and never use it for a paragraph", className: satisfy.className, href: "https://fonts.google.com/specimen/Satisfy" },
];

const SIZES = [
  { name: "Feed post or carousel", size: "1080 x 1350", ratio: "4 / 5", note: "Tall. Use it for most posts. The grid trims a little off each side." },
  { name: "Reel or story", size: "1080 x 1920", ratio: "9 / 16", note: "Keep words and faces out of the top and bottom 250 pixels, where buttons cover them." },
];

/** Logos to download, colors to copy, fonts and sizes: what every graphic is made from. */
export default function PlannerBrandKit({ month }: { month: string }) {
  const toast = useToast();

  async function copy(hex: string) {
    try {
      await navigator.clipboard.writeText(hex);
      toast.success(`${hex} copied.`);
    } catch {
      toast.error(`Your browser didn't allow copying. The code is ${hex}.`);
    }
  }

  return (
    <div className="flex flex-col gap-11">
      <div className="flex flex-col gap-6">
        <PlannerHeader month={month} view="brand" newPostHref={`${PLANNER_PATH}?new=${todayInReno()}&month=${month}`} />
        <Banner title="What Makes It Look Like Us" script="Warm, simple, local." photos={["/membership/waste-less-shop.jpg"]} compact>
          <p className={bannerText}>Everything you need to make a graphic: our logos, colors, fonts and sizes. Stick to these and every post matches.</p>
        </Banner>
      </div>

      <section aria-labelledby="brand-logos" className="flex flex-col gap-3">
        <h3 id="brand-logos" className={lookTitle}>
          Logos
        </h3>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {LOGOS.map(({ name, file, width, height, background, use }) => (
            <li key={name} className={`${whiteCard} overflow-hidden`}>
              <div className="flex h-[260px] items-center justify-center p-6" style={{ background }}>
                <Image src={file} alt={`Check Local First logo: ${name.toLowerCase()}`} width={width} height={height} className="h-full w-auto object-contain" />
              </div>
              <div className="flex flex-col gap-1 p-4 font-body text-[14px] text-[#596155]">
                <span className="font-semibold text-[#423926]">{name}</span>
                {use}
                <a href={file} download={`check-local-first-${name.toLowerCase().replaceAll(" ", "-")}.png`} aria-label={`Download the ${name.toLowerCase()}`} className={`${linkClass} w-fit`}>
                  Download
                </a>
              </div>
            </li>
          ))}
        </ul>
        <p className={lookText}>Keep the logo small and in a corner. Never stretch it, recolor it or cover a business&apos;s work with it.</p>
      </section>

      <section aria-labelledby="brand-colors" className="flex flex-col gap-3">
        <div>
          <h3 id="brand-colors" className={lookTitle}>
            Colors
          </h3>
          <p className={lookText}>Tap a color to copy its code, then paste it into your design.</p>
        </div>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {COLORS.map(({ name, hex, use }) => (
            <li key={hex}>
              <button type="button" onClick={() => copy(hex)} aria-label={`Copy ${name}, ${hex}`} className={`${whiteCard} flex h-full w-full cursor-pointer flex-col overflow-hidden text-left transition-colors hover:border-[#2c4a34]`}>
                <span className="h-[130px] w-full border-b border-[#dbe0d9]" style={{ background: hex }} />
                <span className="flex flex-col gap-1 p-3 font-body text-[13px] text-[#596155]">
                  <span className="font-semibold text-[14px] text-[#423926]">{name}</span>
                  <span className="text-[#2c4a34] underline">{hex}</span>
                  {use}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className={lookText}>These pairs are easy to read on a phone:</p>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PAIRS.map(({ text, background, label }) => (
            <li key={label} className="rounded-[12px] border border-[#dbe0d9] p-4 font-display font-bold text-[16px]" style={{ color: text, background }}>
              {label}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="brand-fonts" className="flex flex-col gap-3">
        <div>
          <h3 id="brand-fonts" className={lookTitle}>
            Fonts
          </h3>
          <p className={lookText}>The same three as the website. They&apos;re free: search the name in your design app, or download it from Google.</p>
        </div>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FONTS.map(({ name, weight, use, className, href }) => (
            <li key={name} className={`${whiteCard} flex flex-col gap-3 p-6`}>
              <span className={`${className} text-[calc(34px*var(--bigger))] leading-tight text-[#2c4a34]`}>Check Local First</span>
              <span className="font-body text-[14px] text-[#596155]">
                <span className="font-semibold text-[#423926]">
                  {name}, {weight}.
                </span>{" "}
                {use}.
              </span>
              <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Get ${name} from Google Fonts`} className={`${linkClass} w-fit font-body text-[14px]`}>
                Get this font
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="brand-sizes" className="flex flex-col gap-3">
        <h3 id="brand-sizes" className={lookTitle}>
          Sizes
        </h3>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SIZES.map(({ name, size, ratio, note }) => (
            <li key={name} className={`${whiteCard} flex items-center gap-4 p-4`}>
              <span aria-hidden="true" className="h-[150px] flex-shrink-0 rounded-[6px] bg-[#9ca889]" style={{ aspectRatio: ratio }} />
              <span className="flex flex-col gap-1 font-body text-[14px] text-[#596155]">
                <span className="font-semibold text-[#423926]">{name}</span>
                <span className="text-[#2c4a34]">{size} pixels</span>
                {note}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <p className={lookText}>
        How we write and how our photos should look are in the{" "}
        <Link href={plannerHref(month, "guide")} className={linkClass}>
          Guide
        </Link>
        .
      </p>
    </div>
  );
}
