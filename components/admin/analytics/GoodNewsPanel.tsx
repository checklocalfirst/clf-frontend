"use client";

import { useId, useState } from "react";
import { pillPrimary, pillSecondary } from "@/components/admin/look/styles";
import FormField from "@/components/FormField";
import { useToast } from "@/components/dashboard/ToastProvider";
import { linkClass } from "@/components/team/social/shared";
import type { ListingActivity } from "@/lib/admin/analytics";
import { gmailLink, goodNews } from "@/lib/admin/goodNews";
import { useToken } from "@/lib/auth";
import { daysAgo, lastContactLabel, logContact, type BoardListing } from "@/lib/team/listingsBoard";

type Way = "instagram" | "email";

/**
 * A message with the good news, ready for an Instagram DM or an email (Tessa, 2027-01-02).
 * Nothing is sent from here: it's copied or opened in Gmail, and logged once it's been sent,
 * so nobody writes the same owner twice.
 */
export default function GoodNewsPanel({ listing, top, owner, onLogged }: {
  listing: ListingActivity;
  top: boolean;
  /** How to reach them, from the listings board. */
  owner: BoardListing | undefined;
  onLogged: () => void;
}) {
  const token = useToken();
  const toast = useToast();
  const id = useId();
  const words = goodNews(listing, { top, firstName: owner?.contact?.owner_first_name });
  const instagram = owner?.instagram_url?.startsWith("https://") ? owner.instagram_url : null;
  const address = owner?.contact?.email ?? null;
  const [way, setWay] = useState<Way>(instagram || !address ? "instagram" : "email");
  const [text, setText] = useState({ instagram: words.dm, email: words.email });
  const [subject, setSubject] = useState(words.subject);
  const [logging, setLogging] = useState(false);
  const last = owner?.last_contact;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text[way]);
      toast.success("Message copied.");
    } catch {
      toast.error("The message couldn't be copied. Select the words and copy them instead.");
    }
  }

  async function log() {
    if (!token) return;
    setLogging(true);
    try {
      await logContact(token, listing.id, { channel: way, note: "Sent the good news about their numbers", message: way === "email" ? `${subject}\n\n${text.email}` : text.instagram });
      toast.success(`Saved to ${listing.name}'s contact history.`);
      onLogged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That didn't save. Please try again.");
      setLogging(false);
    }
  }

  return (
    <div className="mt-3 flex w-full max-w-[820px] flex-col gap-4 border-t border-[#eee7d4] pt-5">
      <div role="group" aria-label="How to send it" className="flex flex-wrap gap-2">
        {(["instagram", "email"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={way === value}
            onClick={() => setWay(value)}
            className={`cursor-pointer rounded-full border px-5 py-[8px] font-body font-semibold text-[14px] ${way === value ? "border-[#2c4a34] bg-[#2c4a34] text-white" : "border-[#dbe0d9] bg-white text-[#423926] hover:border-[#2c4a34]"}`}
          >
            {value === "instagram" ? "Instagram Message" : "Email"}
          </button>
        ))}
      </div>
      {last && (
        <p className="font-body text-[14px] text-[#596155]">
          Last contact: {lastContactLabel(last)}, {daysAgo(last.at)}
        </p>
      )}
      {way === "email" && <FormField id={`${id}-subject`} label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />}
      <FormField
        as="textarea"
        id={`${id}-message`}
        label="Message"
        hint="Change anything you like before you send it."
        rows={way === "email" ? 13 : 7}
        value={text[way]}
        onChange={(e) => setText((now) => ({ ...now, [way]: e.target.value }))}
      />
      <div className="flex flex-wrap items-center gap-3">
        {way === "instagram" || !address ? (
          <button type="button" onClick={copy} className={pillPrimary}>
            Copy the Message
          </button>
        ) : (
          <a href={gmailLink(address, subject, text.email)} target="_blank" rel="noopener noreferrer" className={pillPrimary}>
            Open in Gmail
          </a>
        )}
        {way === "instagram" && instagram && (
          <a href={instagram} target="_blank" rel="noopener noreferrer" className={pillSecondary}>
            Open Their Instagram
          </a>
        )}
        <button type="button" onClick={log} disabled={logging} className={`${linkClass} cursor-pointer font-body text-[15px]`}>
          {logging ? "Saving…" : "I sent it, save it to their history"}
        </button>
      </div>
      {!owner && <p className="font-body text-[14px] text-[#596155]">How to reach them didn&apos;t load. Refresh the page to see it.</p>}
      {owner && ((way === "instagram" && !instagram) || (way === "email" && !address)) && (
        <p className="font-body text-[14px] text-[#596155]">Their listing doesn&apos;t have {way === "instagram" ? "an Instagram link" : "an email"}, so try {way === "instagram" ? "an email" : "Instagram"} instead.</p>
      )}
    </div>
  );
}
