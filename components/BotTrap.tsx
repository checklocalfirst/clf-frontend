import { TRAP_FIELD } from "@/lib/botCheck";

/**
 * A box only scripts fill in (lib/botCheck.ts). Off the screen rather than display:none,
 * which some scripts skip, and out of the tab order and screen readers' way.
 */
export default function BotTrap() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
      <input type="text" name={TRAP_FIELD} tabIndex={-1} autoComplete="off" defaultValue="" data-1p-ignore data-lpignore="true" />
    </div>
  );
}
