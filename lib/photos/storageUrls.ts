/**
 * Which photo URLs go through Next's image optimiser.
 *
 * Vercel bills every image it transforms, and `/_next/image?url=…` fetches whatever URL
 * it's given if next.config.ts allows it. Allowing "*.supabase.co" would let anyone run
 * up our bill with photos from their own Supabase project, so only public files in OUR
 * project's Storage are allowed: the exact host from NEXT_PUBLIC_SUPABASE_URL, the public
 * object path, and no query string (public URLs never have one; signed URLs, which do,
 * are shown with a plain <img> instead).
 *
 * next.config.ts imports this file, so it must stay free of React and of "@/" imports.
 */
import type { RemotePattern } from "next/dist/shared/lib/image-config";

/** Where Supabase serves public Storage objects (every public bucket). */
export const PUBLIC_STORAGE_PATH = "/storage/v1/object/public/";

/** The Supabase project URL that photos are stored under, e.g. https://abcd.supabase.co. */
export function supabaseProjectUrl(value: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): URL | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

/**
 * The one `images.remotePatterns` entry: public Storage objects in this project only.
 * Throws when NEXT_PUBLIC_SUPABASE_URL is missing or not a URL, so a build can never
 * quietly allow every host (or no photos at all).
 */
export function storageImagePattern(value: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): RemotePattern {
  const url = supabaseProjectUrl(value);
  if (!url) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL is missing or isn't a URL. Set it to the Supabase project URL " +
        "(https://<project-ref>.supabase.co) in .env.local, or in Vercel's environment variables. " +
        "next.config.ts needs it to let listing photos through the image optimiser."
    );
  }
  return {
    protocol: url.protocol === "http:" ? "http" : "https",
    hostname: url.hostname,
    port: url.port,
    pathname: `${PUBLIC_STORAGE_PATH}**`,
    search: "",
  };
}

/**
 * True for a public photo in this project's Storage: exactly what `storageImagePattern`
 * lets through. Signed URLs (photos in review), other hosts and blob: previews are false.
 */
export function isPublicStorageUrl(src: string, value: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): boolean {
  const project = supabaseProjectUrl(value);
  if (!project) return false;
  try {
    const url = new URL(src);
    return (
      url.protocol === project.protocol &&
      url.host === project.host &&
      url.pathname.startsWith(PUBLIC_STORAGE_PATH) &&
      url.search === ""
    );
  } catch {
    return false;
  }
}

/**
 * For next/image's `unoptimized`: true for a remote URL the optimiser would refuse (not a
 * public photo in our Storage, say an older row on another host), so it's shown as it is
 * rather than as a broken image. Files from /public (relative paths) are optimised as usual.
 */
export function skipsImageOptimiser(src: string): boolean {
  return /^https?:\/\//i.test(src) && !isPublicStorageUrl(src);
}
