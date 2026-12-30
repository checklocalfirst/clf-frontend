import type { Metadata } from "next";
import AppointmentsView from "@/components/team/appointments/AppointmentsView";

export const metadata: Metadata = {
  title: "Appointments — Admin — Check Local First",
};

export default function AppointmentsRoute() {
  return <AppointmentsView />;
}
