import { Suspense } from "react";
import PeopleView from "@/components/admin/PeopleView";

export default function AdminUsersPage() {
  return (
    <Suspense>
      <PeopleView />
    </Suspense>
  );
}
