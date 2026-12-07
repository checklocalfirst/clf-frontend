/**
 * Pieces of the listing page's schema.org data (the JSON-LD search engines read), shaped
 * the way Google's LocalBusiness guidelines ask for them.
 */
import type { BusinessHours } from "@/lib/directory";
import { DAY_KEYS, DAY_LABELS } from "@/lib/hours";

/** A 10-digit US number as "+1-775-555-0142": with the country code, as schema.org asks. */
export function schemaTelephone(digits: string): string {
  return `+1-${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export interface OpeningHoursSpecification {
  "@type": "OpeningHoursSpecification";
  dayOfWeek: string[];
  opens: string;
  closes: string;
}

/**
 * The week's hours as schema.org OpeningHoursSpecification entries, days with the same
 * hours grouped together. Closed days are left out. Undefined when there are no hours to
 * show (none set, or the owner hides them), so the key drops out of the JSON.
 */
export function openingHoursSpecification(hours: BusinessHours | null): OpeningHoursSpecification[] | undefined {
  if (!hours) return undefined;
  const groups = new Map<string, OpeningHoursSpecification>();
  for (const day of DAY_KEYS) {
    const { closed, open, close } = hours[day] ?? { closed: true };
    if (closed || !open || !close) continue;
    const key = `${open}-${close}`;
    const group = groups.get(key) ?? { "@type": "OpeningHoursSpecification", dayOfWeek: [], opens: open, closes: close };
    group.dayOfWeek.push(DAY_LABELS[day]);
    groups.set(key, group);
  }
  return groups.size > 0 ? [...groups.values()] : undefined;
}
