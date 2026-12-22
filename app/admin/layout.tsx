import type { Metadata } from "next";
import type { ReactNode } from "react";
import RequireAuth from "@/components/RequireAuth";
import AdminShell from "@/components/dashboard/AdminShell";
import TeamGate from "@/components/admin/TeamGate";

export const metadata: Metadata = {
  title: "Admin",
};

/** Admins see everything here; team accounts (staff and interns) only the team pages. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth allow={["admin", "team"]}>
      <TeamGate>
        <AdminShell>{children}</AdminShell>
      </TeamGate>
    </RequireAuth>
  );
}
