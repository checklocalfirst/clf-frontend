import type { Metadata } from "next";
import NotesView from "@/components/team/library/NotesView";

export const metadata: Metadata = {
  title: "Notes — Admin — Check Local First",
};

export default function NotesRoute() {
  return <NotesView />;
}
