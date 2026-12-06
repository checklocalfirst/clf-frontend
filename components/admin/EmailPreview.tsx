"use client";

import type { OutreachPreview } from "@/lib/admin/outreach";

type Sample = NonNullable<OutreachPreview["sample"]>;

/**
 * One rendered example of an outreach email: who (masked), subject, the HTML and the
 * plain-text version.
 *
 * The HTML goes in an iframe with an empty `sandbox`: no scripts, no forms, no access to
 * this page. The session token lives in localStorage, so email HTML must never be put
 * into the admin page itself, however much we trust the templates.
 */
export default function EmailPreview({ sample }: { sample: Sample }) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-body text-[13px]">
        <dt className="font-semibold text-[#596155]">To (example)</dt>
        <dd className="text-[#423926]">{sample.to_masked}</dd>
        <dt className="font-semibold text-[#596155]">Subject</dt>
        <dd className="text-[#423926]">{sample.subject}</dd>
      </dl>
      <iframe
        title={`Email preview: ${sample.subject}`}
        sandbox=""
        srcDoc={sample.html}
        className="h-[420px] w-full rounded-[8px] border border-[#dbe0d9] bg-white"
      />
      <details className="font-body text-[13px] text-[#423926]">
        <summary className="cursor-pointer font-semibold">Plain-text version</summary>
        <pre className="mt-2 whitespace-pre-wrap rounded-[8px] bg-[#faf8f5] p-3 font-body text-[13px]">{sample.text}</pre>
      </details>
    </div>
  );
}
