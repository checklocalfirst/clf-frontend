import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import type { ReactNode } from "react";
import RequireAuth from "@/components/RequireAuth";
import AdminShell from "@/components/dashboard/AdminShell";
import TeamGate from "@/components/admin/TeamGate";
import "./admin.css";

export const metadata: Metadata = {
  title: "Admin",
};

/** The plain sister of the site's IBM Plex Mono, for the admin area only (admin.css). */
const ibmPlexSans = IBM_Plex_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-ibm-plex-sans",
});

/** Admins see everything here; team accounts (staff and interns) only the team pages. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth allow={["admin", "team"]}>
      <TeamGate>
        <div className={`admin-look ${ibmPlexSans.variable} flex-1 flex flex-col`}>
          <AdminShell>{children}</AdminShell>
        </div>
      </TeamGate>
    </RequireAuth>
  );
}
