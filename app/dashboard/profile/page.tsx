import { redirect } from "next/navigation";

// The all-in-one profile editor became the step-by-step listing wizard (PLAN §10.3).
// Kept as a redirect so bookmarks and old emails still land somewhere useful.
export default function ProfilePage() {
  redirect("/dashboard/listing");
}
