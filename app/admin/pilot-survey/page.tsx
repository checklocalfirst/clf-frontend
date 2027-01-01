import type { Metadata } from "next";
import SurveyResultsView from "@/components/admin/SurveyResultsView";

export const metadata: Metadata = {
  title: "Pilot survey — Admin — Check Local First",
};

export default function PilotSurveyResultsPage() {
  return <SurveyResultsView />;
}
