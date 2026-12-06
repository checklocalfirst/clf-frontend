import { redirect } from "next/navigation";

// Services are the listing's keywords now, edited in the wizard's keywords step.
export default function ServicesPage() {
  redirect("/dashboard/listing/keywords");
}
