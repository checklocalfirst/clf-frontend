"use client";

import { useState } from "react";
import { useToken } from "@/lib/auth";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { formatDate } from "@/lib/dates";
import FormField from "@/components/FormField";
import ErrorSummary from "@/components/ErrorSummary";
import { useToast } from "@/components/dashboard/ToastProvider";
import {
  CHANNEL_LABELS,
  contactTitle,
  daysAgo,
  getContacts,
  logContact,
  removeContact,
  type ContactChannel,
} from "@/lib/team/listingsBoard";

/** Today on the viewer's calendar, as a date input wants it: "2026-12-20". */
function todayInput(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/**
 * One business's contact history on the listings board: what the team logged (email by hand,
 * Instagram DM, text, call) and what the website emailed, newest first, plus a small form to log
 * a new one. Meant to stop two people emailing the same owner twice.
 */
export default function ContactHistory({
  businessId,
  businessName,
  onChanged,
}: {
  businessId: number;
  businessName: string;
  onChanged: () => void;
}) {
  const token = useToken();
  const toast = useToast();
  const { data: entries, loading, error, refetch } = useApiResource((t) => getContacts(t, businessId), [businessId]);
  const form = useFormSubmit({ idPrefix: `contact-${businessId}-`, fields: { channel: "How", contacted_at: "When", note: "Note" } });
  const [values, setValues] = useState<{ channel: ContactChannel; date: string; note: string }>({
    channel: "instagram",
    date: todayInput(),
    note: "",
  });

  const handleSubmit = form.handleSubmit(async () => {
    if (!token) return;
    // Today means "just now"; an earlier day is logged at noon, so it lands on that day.
    const contacted_at =
      values.date && values.date !== todayInput() ? new Date(`${values.date}T12:00:00`).toISOString() : undefined;
    await logContact(token, businessId, { channel: values.channel, note: values.note.trim() || undefined, contacted_at });
    setValues((v) => ({ ...v, note: "" }));
    toast.success("Contact logged.");
    refetch();
    onChanged();
  });

  async function remove(contactId: number) {
    if (!token) return;
    try {
      await removeContact(token, businessId, contactId);
      toast.success("Entry removed.");
      refetch();
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That didn't work. Refresh the page and try again.");
    }
  }

  return (
    <div className="flex flex-col gap-4 border-t border-[#dbe0d9] pt-3">
      <div className="flex flex-col gap-2">
        <h4 className="font-display font-bold text-[14px] text-[#423926]">Contact history</h4>
        {loading && !entries && <p className="font-body text-[13px] text-[#596155]">Loading…</p>}
        {error && <p className="font-body text-[13px] text-red-600">{error}</p>}
        {entries && entries.length === 0 && (
          <p className="font-body text-[13px] text-[#596155]">
            Nothing yet. Log it below when you reach out, so nobody doubles up.
          </p>
        )}
        {entries && entries.length > 0 && (
          <ul className="flex flex-col gap-2">
            {entries.map((entry, i) => (
              <li key={entry.id ?? `website-${i}`} className="font-body text-[13px] text-[#423926] flex flex-col gap-[2px]">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-semibold">{contactTitle(entry)}</span>
                  <span className="text-[#596155]">
                    {formatDate(entry.at)} ({daysAgo(entry.at)})
                    {entry.by ? `, ${entry.by}` : entry.source === "website" ? ", sent automatically" : ""}
                  </span>
                  {entry.can_remove && entry.id !== null && (
                    <button
                      type="button"
                      onClick={() => remove(entry.id!)}
                      className="text-[12px] text-[#596155] underline hover:text-red-600 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </span>
                {entry.note && <span className="text-[#596155]">{entry.note}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 bg-[#faf8f5] rounded-[10px] p-3"
        aria-label={`Log a contact with ${businessName}`}
      >
        <ErrorSummary {...form.summary} />
        <div className="flex flex-col sm:flex-row gap-3">
          <FormField
            as="select"
            label="How"
            {...form.field("channel")}
            value={values.channel}
            onChange={(e) => setValues((v) => ({ ...v, channel: e.target.value as ContactChannel }))}
            className="sm:w-[200px]"
          >
            {(Object.keys(CHANNEL_LABELS) as ContactChannel[]).map((channel) => (
              <option key={channel} value={channel}>
                {CHANNEL_LABELS[channel]}
              </option>
            ))}
          </FormField>
          <FormField
            label="When"
            type="date"
            {...form.field("contacted_at")}
            value={values.date}
            max={todayInput()}
            onChange={(e) => setValues((v) => ({ ...v, date: e.target.value }))}
            className="sm:w-[180px]"
          />
        </div>
        <FormField
          label="Note"
          {...form.field("note")}
          value={values.note}
          maxLength={500}
          onChange={(e) => setValues((v) => ({ ...v, note: e.target.value }))}
          hint='Optional. What you asked for, like "asked for a main photo". No email addresses or phone numbers.'
        />
        <button
          type="submit"
          disabled={form.submitting}
          className="self-start bg-[#2c4a34] rounded-[8px] px-5 py-[10px] font-display font-bold text-[13px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {form.submitting ? "Saving…" : "Log contact"}
        </button>
      </form>
    </div>
  );
}
