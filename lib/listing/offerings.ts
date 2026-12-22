import type { Service } from "@/lib/directory";

/**
 * The offerings a listing shows: "Body Piercing", "Body Jewelry". An offering is a named
 * group with its search keywords in `description`. A row without any is a lone search
 * keyword ("laptop repair near me"), which is for the search box, not for reading.
 */
export function offeringNames(services: readonly Pick<Service, "id" | "name" | "description">[]): string[] {
  const names = [...services]
    .sort((a, b) => a.id - b.id)
    .filter((s) => s.description?.trim())
    .map((s) => s.name.trim())
    .filter(Boolean);
  return [...new Set(names)];
}
