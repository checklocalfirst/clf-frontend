import Link from "next/link";

export const primaryButtonCls =
  "w-full sm:w-auto sm:min-w-[200px] bg-[#2c4a34] rounded-[8px] px-6 py-[14px] font-display font-bold text-[15px] text-white hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed text-center";

export const secondaryLinkCls =
  "font-display font-bold text-[14px] text-[#2c4a34] underline underline-offset-4 hover:text-[#253022] cursor-pointer";

/**
 * The buttons at the bottom of a setup screen: the main action (a submit button), an
 * optional quieter one ("Skip for now"), and an optional Back link.
 */
export default function StepActions({
  label,
  busyLabel = "Saving…",
  busy = false,
  disabled = false,
  secondary,
  backHref,
}: {
  label: string;
  busyLabel?: string;
  busy?: boolean;
  disabled?: boolean;
  /** A link (href) or a button (onClick) shown next to the main action. */
  secondary?: { label: string; href: string } | { label: string; onClick: () => void };
  backHref?: string | null;
}) {
  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <button type="submit" disabled={busy || disabled} className={primaryButtonCls}>
          {busy ? busyLabel : label}
        </button>
        {secondary &&
          ("href" in secondary ? (
            <Link href={secondary.href} className={`${secondaryLinkCls} text-center sm:text-left`}>
              {secondary.label}
            </Link>
          ) : (
            <button type="button" onClick={secondary.onClick} disabled={busy} className={secondaryLinkCls}>
              {secondary.label}
            </button>
          ))}
      </div>
      {backHref && (
        <Link href={backHref} className="self-start font-body text-[13px] text-[#596155] hover:text-[#423926]">
          ← Back
        </Link>
      )}
    </div>
  );
}
