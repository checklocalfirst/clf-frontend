"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ApiError, ERROR_MESSAGES } from "@/lib/api";
import { cancelVisit, meetingLine, moveVisit, slotLabel, viewVisit, type OwnerVisit, type Slot } from "@/lib/visits";
import TimePicker from "./TimePicker";

// The hash is only known in the browser; on the server (and the first render) it is null.
const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const getHash = () => window.location.hash;
const getServerHash = () => null;

const errorText = (err: unknown) => (err instanceof ApiError ? err.message : ERROR_MESSAGES.generic);
const main = "min-h-[50px] rounded-full bg-[#2c4a34] px-6 font-display font-bold text-[16px] text-white cursor-pointer hover:bg-[#253022] transition-colors disabled:opacity-60";
const other = "min-h-[50px] rounded-full border border-[#9ca889] bg-white px-6 font-display font-bold text-[16px] text-[#2c4a34] cursor-pointer hover:border-[#2c4a34] transition-colors disabled:opacity-60";

/** /visit/manage#t=…, from the visit's emails. Opening it changes nothing: mail scanners open links too. */
export default function ManageVisit() {
  const hash = useSyncExternalStore(subscribe, getHash, getServerHash);
  const token = hash === null ? null : new URLSearchParams(hash.replace(/^#/, "")).get("t");
  const [visit, setVisit] = useState<OwnerVisit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [doing, setDoing] = useState<"move" | "cancel" | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    viewVisit(token)
      .then((data) => {
        if (!cancelled) setVisit(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function save(action: () => Promise<OwnerVisit>, message: string) {
    setBusy(true);
    setError(null);
    try {
      setVisit(await action());
      setDoing(null);
      setSaved(message);
    } catch (err) {
      setError(errorText(err));
      setRound((n) => n + 1);
    } finally {
      setSlot(null);
      setBusy(false);
    }
  }

  if (hash !== null && !token) return <Message title="Your visit" text="This page needs the link from your email. Open the email and press Move or cancel your visit." />;
  if (!visit) return error ? <Message title="We couldn't open your visit" text={error} /> : <p className="font-body text-[15px] text-[#596155]">Loading…</p>;

  const cancelled = visit.status === "cancelled";
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <h1 className="font-display font-bold text-[34px] md:text-[48px] leading-[1.1] tracking-[-0.5px] text-brown">{cancelled ? "This visit is cancelled" : "Your visit"}</h1>
        {saved && (
          <p role="status" className="font-body text-[15px] text-[#2c4a34] bg-[#e7efe5] rounded-[10px] px-4 py-3">
            {saved}
          </p>
        )}
        <p className={`font-display font-bold text-[19px] ${cancelled ? "text-[#596155] line-through" : "text-[#2c4a34]"}`}>{visit.when}</p>
        {!cancelled && <p className="font-body text-[17px] text-[#423926]">{meetingLine(visit)}</p>}
      </div>

      {error && (
        <p role="alert" className="font-body text-[15px] text-red-700">
          {error}
        </p>
      )}

      {visit.can_change && !doing && (
        <div className="flex flex-wrap gap-3">
          <button type="button" className={main} onClick={() => setDoing("move")}>
            Pick a new time
          </button>
          <button type="button" className={other} onClick={() => setDoing("cancel")}>
            Cancel this visit
          </button>
        </div>
      )}

      {visit.can_change && doing === "move" && token && (
        <div className="flex flex-col gap-5">
          <TimePicker key={round} kind={visit.kind} place={visit.place} picked={slot} onPick={setSlot} />
          <div className="flex flex-wrap gap-3">
            <button type="button" className={main} disabled={!slot || busy} onClick={() => slot && save(() => moveVisit(token, slot), "Your visit is moved. We're sending you an email with the new time.")}>
              {busy ? "Moving…" : slot ? `Move to ${slotLabel(slot)}` : "Pick a time above"}
            </button>
            <button type="button" className={other} disabled={busy} onClick={() => setDoing(null)}>
              Keep my time
            </button>
          </div>
        </div>
      )}

      {visit.can_change && doing === "cancel" && token && (
        <div className="flex flex-col gap-4">
          <p className="font-body text-[17px] text-[#423926]">Cancel your visit?</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={main} disabled={busy} onClick={() => save(() => cancelVisit(token), "No problem! Your visit is cancelled.")}>
              {busy ? "Cancelling…" : "Yes, cancel it"}
            </button>
            <button type="button" className={other} disabled={busy} onClick={() => setDoing(null)}>
              Keep it
            </button>
          </div>
        </div>
      )}

      {!visit.can_change && (
        <Link href="/visit" className="font-body text-[16px] text-[#2c4a34] underline">
          Book a new visit
        </Link>
      )}
    </div>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="font-display font-bold text-[28px] text-[#423926] leading-tight">{title}</h1>
      <p className="font-body text-[16px] text-[#596155]">{text}</p>
      <Link href="/visit" className="font-body text-[16px] text-[#2c4a34] underline">
        Book a visit
      </Link>
    </div>
  );
}
