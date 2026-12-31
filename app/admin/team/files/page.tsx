import type { Metadata } from "next";
import FilesView from "@/components/team/library/FilesView";

export const metadata: Metadata = {
  title: "Files — Admin — Check Local First",
};

export default function FilesRoute() {
  return <FilesView />;
}
