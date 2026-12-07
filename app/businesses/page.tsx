import { redirect } from "next/navigation";

/**
 * /businesses has no page of its own (listings live at /businesses/<slug>), but it's an
 * easy URL to guess or trim back to: send it to the full list of businesses.
 */
export default function BusinessesIndex(): never {
  redirect("/search");
}
