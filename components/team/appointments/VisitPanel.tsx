"use client";

import PremiumMark from "@/components/admin/PremiumMark";
import Link from "next/link";
import { useState } from "react";
import FormField from "@/components/FormField";
import { useToast } from "@/components/dashboard/ToastProvider";
import { TEAM_HOME } from "@/lib/accountAreas";
import { useAuth, useToken } from "@/lib/auth";
import { formatTime12h } from "@/lib/hours";
import { formatPhone } from "@/lib/normalize";
import { cancelVisit, getVisit, KIND_LABELS, markVisitDone, moveVisit, WHERE_LABELS, type VisitDetail } from "@/lib/team/appointments";
import { formatDay, renoClock, todayInReno } from "@/lib/team/socialPlanner";
import { useApiResource } from "@/lib/useApiResource";
import { usePress } from "../home/act";
import { linkClass, LoadError, primaryButton, secondaryButton } from "../social/shared";

/** One visit: how to reach the owner, what their listing still needs, and what to do about it. */
export default function VisitPanel({ id, onChanged, onClose }: { id: number; onChanged: () => void; onClose: () => void }) {
  const { data: visit, error, refetch } = useApiResource((token) => getVisit(token, id), [id]);
  return (
    <section aria-label="The visit you opened" className="bg-white border border-[#9ca889] rounded-[16px] p-5 flex flex-col gap-4">
      {error && !visit ? <LoadError message={error} retry={refetch} /> : visit ? <Panel visit={visit} onChanged={onChanged} reload={refetch} onClose={onClose} /> : <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
    </section>
  );
}

function Panel({ visit, onChanged, reload, onClose }: { visit: VisitDetail; onChanged: () => void; reload: () => void; onClose: () => void }) {
  const { user } = useAuth();
  const token = useToken();
  const toast = useToast();
  const [doing, setDoing] = useState<"move" | "cancel" | null>(null);
  const [date, setDate] = useState(visit.date);
  const [time, setTime] = useState(visit.start);
  const { busy, press } = usePress(async (action, done) => {
    await action(token ?? "");
    if (done) toast.success(done);
    setDoing(null);
    onChanged();
  });
  const started = `${visit.date} ${visit.start}` <= renoClock();
  // Only admins can open a business's own admin page.
  const listingHref = visit.listing && (user?.accountType === "admin" ? `/admin/businesses/${visit.listing.id}` : `${TEAM_HOME}/listings`);

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <h3 className="font-display font-bold text-[18px] text-[#423926]">
          {formatDay(visit.date)}, {formatTime12h(visit.start)} to {formatTime12h(visit.end)}: {visit.business_name}
          <PremiumMark id={visit.listing?.id} />
        </h3>
        <button type="button" onClick={onClose} className={`${linkClass} font-body text-[13px] cursor-pointer`}>
          Close
        </button>
      </div>
      <div className="flex flex-col gap-2 font-body text-[14px] text-[#423926]">
        <p>
          {KIND_LABELS[visit.kind]} {WHERE_LABELS[visit.place]}, with {visit.staff}.{" "}
          {visit.place === "zoom" && visit.where.startsWith("https://") && (
            <a href={visit.where} target="_blank" rel="noopener noreferrer" className={linkClass}>
              Open Zoom
            </a>
          )}
          {visit.place === "business" && visit.where}
        </p>
        {visit.maybe_a_home && (
          <p className="bg-[#faf6e9] border border-[#e6dcc0] rounded-[8px] px-3 py-2">
            <strong>Check this address before you go.</strong> We can&apos;t tell that it&apos;s a shop, so it may be a home. If it is, call them and offer {visit.kind === "help" ? "The Nest or Zoom" : "The Nest"} instead.
          </p>
        )}
        <p>
          {visit.owner_name}:{" "}
          <a href={`tel:${visit.phone}`} className={linkClass}>
            {formatPhone(visit.phone)}
          </a>
          ,{" "}
          <a href={`mailto:${visit.email}`} className={`${linkClass} break-all`}>
            {visit.email}
          </a>
        </p>
        <p className="text-[#596155]">
          {!visit.listing
            ? "We couldn't find a listing for this business. They may not have signed up yet."
            : visit.listing.missing.length === 0
              ? "Their listing has everything it needs."
              : `Their listing is still missing: ${visit.listing.missing.map((todo) => todo.label).join(", ")}.`}
        </p>
      </div>

      {doing === null && (
        <div className="flex flex-wrap gap-2">
          {listingHref && (
            <Link href={listingHref} className={secondaryButton}>
              Open listing
            </Link>
          )}
          {visit.can_change && (
            <>
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => setDoing("move")}>
                Move
              </button>
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => setDoing("cancel")}>
                Cancel
              </button>
              {started && (
                <button
                  type="button"
                  className={primaryButton}
                  disabled={busy}
                  onClick={() =>
                    press(async (key) => {
                      await markVisitDone(key, visit.id);
                      reload();
                    }, visit.listing ? "Done. It's in their contact history too." : "Done.")
                  }
                >
                  It happened
                </button>
              )}
            </>
          )}
        </div>
      )}

      {doing === "move" && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void press(async (key) => {
              await moveVisit(key, visit.id, date, time);
              // It may be in another week now.
              onClose();
            }, "Moved. We emailed the owner the new time.");
          }}
        >
          <FormField label="New day" id="move-date" type="date" min={todayInReno()} required value={date} onChange={(e) => setDate(e.target.value)} />
          <FormField label="New time" id="move-time" type="time" step={300} required value={time} onChange={(e) => setTime(e.target.value)} />
          <button type="submit" className={primaryButton} disabled={busy}>
            Move it and email them
          </button>
          <button type="button" className={secondaryButton} disabled={busy} onClick={() => setDoing(null)}>
            Never mind
          </button>
        </form>
      )}

      {doing === "cancel" && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-body text-[14px] text-[#423926]">Cancel this visit? We&apos;ll email {visit.owner_name} to say sorry and offer a new time.</p>
          <button
            type="button"
            className={primaryButton}
            disabled={busy}
            onClick={() =>
              press(async (key) => {
                await cancelVisit(key, visit.id);
                onClose();
              }, "Cancelled. We emailed the owner.")
            }
          >
            Yes, cancel it
          </button>
          <button type="button" className={secondaryButton} disabled={busy} onClick={() => setDoing(null)}>
            Keep it
          </button>
        </div>
      )}
    </>
  );
}
