"use client";

import { LockKeyhole, Users } from "lucide-react";
import type { ReactNode } from "react";
import Banner from "@/components/admin/look/Banner";
import type { Visibility } from "@/lib/team/library";

const CHOICES: { value: Visibility; label: string }[] = [
  { value: "private", label: "Only Tessa" },
  { value: "team", label: "Everyone on the team" },
];

export const smallLink = "cursor-pointer font-body text-[14px] text-[#2c4a34] underline hover:text-[#253022] disabled:opacity-60";

export function PageTitle({ title, script, photo, action, children }: { title: string; script: string; photo: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Banner compact title={title} script={script} photos={[photo]}>
      <div className="flex flex-col items-start gap-5">
        <p className="font-body text-[15px]">{children}</p>
        {action}
      </div>
    </Banner>
  );
}

/** Who sees a file or note. A lock and words, so it doesn't rest on color. */
export function WhoSees({ visibility }: { visibility: Visibility }) {
  const isPrivate = visibility === "private";
  const Icon = isPrivate ? LockKeyhole : Users;
  return (
    <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 font-body text-[12px] font-semibold whitespace-nowrap ${isPrivate ? "bg-[#f9dca4] text-[#423926]" : "bg-[#dfe8d8] text-[#253022]"}`}>
      <Icon aria-hidden size={14} />
      {CHOICES.find(({ value }) => value === visibility)?.label}
    </span>
  );
}

/** "Who can see it". People who can't keep things private are only told that the team will see it. */
export function VisibilityField({ name, value, onChange, canKeepPrivate }: { name: string; value: Visibility; onChange: (value: Visibility) => void; canKeepPrivate: boolean }) {
  if (!canKeepPrivate) return <p className="font-body text-[14px] text-[#596155]">Everyone on the team will see this.</p>;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-1 font-body font-semibold text-[13px] text-[#423926]">Who can see it</legend>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {CHOICES.map((choice) => (
          <label key={choice.value} className="flex w-fit cursor-pointer items-center gap-2 font-body text-[14px] text-[#423926]">
            <input type="radio" name={name} checked={value === choice.value} onChange={() => onChange(choice.value)} className="size-4 accent-[#2c4a34]" />
            {choice.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export type Shown = "all" | Visibility;

/** The search box, and for someone with private things, which ones to show. */
export function FilterBar({ what, typed, onType, shown, onShow, canKeepPrivate }: { what: string; typed: string; onType: (typed: string) => void; shown: Shown; onShow: (shown: Shown) => void; canKeepPrivate: boolean }) {
  const box = "h-[44px] rounded-[8px] border border-[#dbe0d9] bg-white px-4 font-body text-[14px] text-[#423926] outline-none focus:border-[#2c4a34]";
  return (
    <div className="flex flex-wrap gap-3">
      <input type="search" aria-label={`Search ${what}`} placeholder={`Search ${what}`} value={typed} onChange={(e) => onType(e.target.value)} className={`${box} min-w-[220px] flex-1`} />
      {canKeepPrivate && (
        <select aria-label="Which ones to show" value={shown} onChange={(e) => onShow(e.target.value as Shown)} className={box}>
          <option value="all">All {what}</option>
          {CHOICES.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
