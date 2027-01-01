"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { ApiError } from "@/lib/api";
import { normalizeEmail, normalizePhoneForDisplay } from "@/lib/normalize";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { bookVisit, meetingLine, PLACE_LABELS, PLACES, SETUP_FEE_ON, slotLabel, type OwnerVisit, type Slot, type VisitKind, type VisitPlace } from "@/lib/visits";
import TimePicker from "./TimePicker";

const heading = "font-display font-bold text-[22px] md:text-[24px] text-[#423926]";
const EMPTY = { name: "", business_name: "", phone: "", email: "", address: "" };

/** What the setup visit covers. Also in the photo window once it costs $195 (BookPhotos). */
export const SETUP_INCLUDES = [
  ["A photo shoot of your business.", "10 to 20 professional photos, yours to keep and use anywhere."],
  ["Your story, written for you.", "Just talk to us. We'll put it into words."],
  ["Your whole listing, finished.", "Including the words shoppers search for, so they find you."],
  ["A one-on-one sit-down.", "We'll show you your dashboard, so changes are easy."],
] as const;

/** A photo visit booked from the owner's listing: we know who they are, and what they're after. */
export interface PhotoVisit {
  place: VisitPlace;
  contact: Partial<typeof EMPTY>;
  /** Shown once it's booked. */
  onDone: () => void;
}

/**
 * The booking page: what kind of visit, where, when, and how to reach them. With `photos`
 * (BookPhotos) it's always the visit with the photo shoot, and starts filled in.
 */
export default function BookVisit({ photos }: { photos?: PhotoVisit }) {
  const [kind, setKind] = useState<VisitKind | null>(photos ? "setup" : null);
  const [place, setPlace] = useState<VisitPlace>(photos?.place ?? "zoom");
  const [slot, setSlot] = useState<Slot | null>(null);
  const [values, setValues] = useState({ ...EMPTY, ...photos?.contact });
  const [booked, setBooked] = useState<OwnerVisit | null>(null);
  // Bumped to load the open times again, after someone else takes one.
  const [round, setRound] = useState(0);
  const form = useFormSubmit({ fields: { name: "Your name", business_name: "Business name", phone: "Phone", email: "Email", address: "Shop address" }, idPrefix: "visit-" });

  function pickKind(next: VisitKind) {
    setKind(next);
    // Keep the place if this kind of visit can happen there.
    if (!PLACES[next].includes(place)) setPlace(PLACES[next][0]);
    setSlot(null);
  }

  const field = (name: keyof typeof EMPTY) => ({
    ...form.field(name),
    value: values[name],
    onChange: (e: { target: { value: string } }) => setValues((old) => ({ ...old, [name]: e.target.value })),
    onNormalize: (value: string) => setValues((old) => ({ ...old, [name]: value })),
  });

  const submit = form.handleSubmit(async () => {
    if (!kind) return;
    if (!slot) throw ApiError.validation({ time: "Pick a day and time above." });
    const { address, ...contact } = values;
    try {
      setBooked(await bookVisit({ kind, place, ...slot, ...contact, ...(place === "business" ? { address } : {}) }));
    } catch (err) {
      // Someone else took it: show what's open now.
      if (err instanceof ApiError && err.status === 409) {
        setSlot(null);
        setRound((n) => n + 1);
      }
      throw err;
    }
  });

  if (booked) return <Booked visit={booked} email={values.email} onDone={photos?.onDone} />;

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-9">
      {!photos && (
        <>
          <header className="flex flex-col gap-2">
            <h1 className="font-display font-bold text-[34px] md:text-[48px] leading-[1.1] tracking-[-0.5px] text-brown">Sit Down With Us</h1>
            <p className="font-body text-[19px] md:text-[22px] leading-[1.5] text-brown">Someone from our team will meet with you, one on one.</p>
          </header>

          <fieldset className="flex flex-col gap-3">
            <legend className={`${heading} mb-3`}>What kind of visit?</legend>
            <KindCard title="Help me do it myself" price="Free" checked={kind === "help"} onPick={() => pickKind("help")}>
              <p>30 minutes. Ask us anything, or share your screen on Zoom and we&apos;ll walk you through your listing.</p>
            </KindCard>
            <KindCard title="Do it all for me" price={SETUP_FEE_ON ? "$195" : "Free during the pilot"} checked={kind === "setup"} onPick={() => pickKind("setup")}>
              <p>You run your shop. We&apos;ll take care of the rest.</p>
              <ul className="list-disc pl-5 flex flex-col gap-1.5">
                {SETUP_INCLUDES.map(([what, more]) => (
                  <li key={what}>
                    <strong>{what}</strong> {more}
                  </li>
                ))}
              </ul>
              <p className="border-t border-[#9ca889] pt-3">
                <strong>In Reno, a photo shoot alone can cost $350.</strong> {SETUP_FEE_ON ? "This is all of it for $195, paid once." : "Right now, all of this is free."}
              </p>
            </KindCard>
          </fieldset>
        </>
      )}

      {kind && (
        <>
          <fieldset className="flex flex-col gap-3">
            <legend className={`${heading} mb-3`}>Where?</legend>
            <div className={`grid gap-3 ${PLACES[kind].length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"}`}>
              {PLACES[kind].map((option) => (
                <label
                  key={option}
                  className={`h-[48px] rounded-[10px] border flex items-center justify-center font-body text-[15px] cursor-pointer transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#2c4a34] ${
                    place === option ? "bg-[#2c4a34] border-[#2c4a34] text-white" : "bg-white border-[#dbe0d9] text-[#423926] hover:border-[#2c4a34]"
                  }`}
                >
                  <input
                    type="radio"
                    name="place"
                    className="sr-only"
                    checked={place === option}
                    onChange={() => {
                      setPlace(option);
                      setSlot(null);
                    }}
                  />
                  {PLACE_LABELS[option]}
                </label>
              ))}
            </div>
            {place === "nest" && <p className="font-body text-[14px] text-[#596155]">The Nest is Tessa&apos;s shop at 201 Keystone Ave, Reno.</p>}
            {place === "business" && (
              <FormField
                label="Shop address"
                {...field("address")}
                autoComplete="street-address"
                hint={kind === "help" ? "We visit places that are open to customers. Work from home? Pick Zoom, Phone or The Nest." : "We visit places that are open to customers. Work from home? Pick The Nest."}
              />
            )}
          </fieldset>

          <section aria-labelledby="visit-when" className="flex flex-col gap-3">
            <h2 id="visit-when" className={heading}>
              When?
            </h2>
            <TimePicker key={`${kind}:${place}:${round}`} kind={kind} place={place} picked={slot} onPick={setSlot} />
          </section>

          <section aria-labelledby="visit-reach" className="flex flex-col gap-4">
            <h2 id="visit-reach" className={heading}>
              How do we reach you?
            </h2>
            <ErrorSummary {...form.summary} />
            <FormField label="Your name" {...field("name")} autoComplete="name" />
            <FormField label="Business name" {...field("business_name")} autoComplete="organization" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Phone" {...field("phone")} type="tel" autoComplete="tel" normalize={normalizePhoneForDisplay} />
              <FormField label="Email" {...field("email")} type="email" autoComplete="email" normalize={normalizeEmail} />
            </div>
            <button
              type="submit"
              disabled={form.submitting}
              className="mt-2 min-h-[54px] rounded-full bg-[#2c4a34] px-6 font-display font-bold text-[18px] text-white cursor-pointer hover:bg-[#253022] transition-colors disabled:opacity-60"
            >
              {form.submitting ? "Booking…" : slot ? `Book ${slotLabel(slot)}` : "Book my visit"}
            </button>
          </section>
        </>
      )}
    </form>
  );
}

function KindCard({ title, price, checked, onPick, children }: { title: string; price: string; checked: boolean; onPick: () => void; children: ReactNode }) {
  return (
    <label
      className={`rounded-[14px] border p-5 flex flex-col gap-2 font-body text-[15px] leading-normal cursor-pointer transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#2c4a34] ${
        checked ? "bg-[#2c4a34] border-[#2c4a34] text-white" : "bg-white border-[#dbe0d9] text-[#423926] hover:border-[#2c4a34]"
      }`}
    >
      <input type="radio" name="kind" className="sr-only" checked={checked} onChange={onPick} />
      <span className="flex items-baseline justify-between gap-4 font-display font-bold text-[20px]">
        <span className="shrink-0">{title}</span>
        <span className="text-right">{price}</span>
      </span>
      {children}
    </label>
  );
}

function Booked({ visit, email, onDone }: { visit: OwnerVisit; email: string; onDone?: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The form is gone, so move to the news (and tell screen readers).
  useEffect(() => {
    headingRef.current?.focus();
    if (!onDone) window.scrollTo({ top: 0 });
  }, [onDone]);
  return (
    <div className="flex flex-col gap-4 py-6">
      <h1 ref={headingRef} tabIndex={-1} className="font-display font-bold text-[34px] md:text-[48px] leading-[1.1] tracking-[-0.5px] text-brown outline-none">
        You&apos;re Booked!
      </h1>
      <p className="font-display font-bold text-[19px] text-[#2c4a34]">{visit.when}</p>
      <p className="font-body text-[17px] text-[#423926]">{meetingLine(visit)}</p>
      <p className="font-body text-[15px] text-[#596155]">
        We&apos;re sending the details to {email}. That email also adds the visit to your calendar, and has a link if you need to move or cancel.
      </p>
      {onDone && (
        <button type="button" onClick={onDone} className="self-start min-h-[48px] rounded-full bg-[#2c4a34] px-6 font-display font-bold text-[15px] text-white cursor-pointer hover:bg-[#253022] transition-colors">
          Back to my listing
        </button>
      )}
    </div>
  );
}
