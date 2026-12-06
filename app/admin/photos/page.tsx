import type { Metadata } from "next";
import PhotoReviewPage from "@/components/admin/PhotoReviewPage";

export const metadata: Metadata = {
  title: "Photo review — Admin — Check Local First",
};

// The review queue for owner photos. Approval only ever happens here, after signing in;
// the "photos waiting" email just links to this page.
export default function AdminPhotoReviewRoute() {
  return <PhotoReviewPage />;
}
