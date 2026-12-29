"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { primaryButton, secondaryButton } from "@/components/team/social/shared";
import { privateDetails, type Message } from "@/lib/team/messageBoard";
import { useFormSubmit } from "@/lib/useFormSubmit";

/** Writing a message, changing one, or rewording a write-up before it's shared. */
export default function MessageForm({
  id,
  label,
  start = { title: "", body: "" },
  submitLabel,
  offerReadAgain = false,
  onSubmit,
  onCancel,
}: {
  /** Keeps field ids apart when two forms are open. */
  id: string;
  label: string;
  start?: Message;
  submitLabel: string;
  /** For a message people may have ticked already: ask them to read it again? */
  offerReadAgain?: boolean;
  onSubmit: (message: Message, readAgain: boolean) => Promise<void>;
  onCancel: () => void;
}) {
  const form = useFormSubmit({ idPrefix: `message-${id}-`, fields: { title: "Title", body: "Message" } });
  const [values, setValues] = useState<Message>({ title: start.title, body: start.body });
  const [readAgain, setReadAgain] = useState(false);

  return (
    <form
      aria-label={label}
      onSubmit={form.handleSubmit(async () => {
        await onSubmit(values, readAgain);
        onCancel(); // saved, so close
      })}
      className="flex flex-col gap-3 rounded-[12px] border border-[#dbe0d9] bg-white p-4"
    >
      <ErrorSummary {...form.summary} />
      <FormField label="Title" {...form.field("title")} value={values.title} maxLength={120} onChange={(e) => setValues((v) => ({ ...v, title: e.target.value }))} />
      <FormField as="textarea" label="Message" {...form.field("body")} value={values.body} maxLength={4000} rows={5} onChange={(e) => setValues((v) => ({ ...v, body: e.target.value }))} />
      <PrivateWarning message={values} />
      {offerReadAgain && (
        <label className="flex w-fit cursor-pointer items-center gap-3 font-body text-[14px] text-[#423926]">
          <input type="checkbox" checked={readAgain} onChange={(e) => setReadAgain(e.target.checked)} className="size-4 accent-[#2c4a34]" />
          Ask everyone to read and tick it again
        </label>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={form.submitting} className={primaryButton}>
          {form.submitting ? "Saving…" : submitLabel}
        </button>
        <button type="button" onClick={onCancel} disabled={form.submitting} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function PrivateWarning({ message }: { message: Message }) {
  const found = privateDetails(message);
  if (found.length === 0) return null;
  return (
    <p role="status" className="rounded-[8px] bg-[#f9dca4] px-3 py-2 font-body text-[13px] text-[#423926]">
      This has {new Intl.ListFormat("en").format(found)} in it, and the whole team will see it.
    </p>
  );
}
