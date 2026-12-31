"use client";

import { useState } from "react";
import Link from "next/link";
import { useApiResource } from "@/lib/useApiResource";
import { ACCOUNT_TYPE_LABELS, listAdminUsers, type AdminUser } from "@/lib/admin/users";
import DataTable, { type Column } from "@/components/dashboard/DataTable";
import Pager from "@/components/dashboard/Pager";

export default function AdminUsersPage() {
  const [page, setPage] = useState(1);
  const { data, loading, error } = useApiResource((t) => listAdminUsers(t, { page, limit: 20 }), [page]);

  const columns: Column<AdminUser>[] = [
    {
      key: "name",
      header: "Name",
      render: (u) => (
        <Link
          href={`/admin/users/${u.user_id}`}
          className="font-display font-bold text-[13px] text-[#253022] hover:underline"
        >
          {u.first_name} {u.last_name}
        </Link>
      ),
    },
    { key: "email", header: "Email", render: (u) => u.email },
    { key: "type", header: "Account type", render: (u) => ACCOUNT_TYPE_LABELS[u.account_type] ?? u.account_type },
    { key: "created", header: "Created", render: (u) => new Date(u.created_at).toLocaleDateString() },
  ];

  return (
    <div className="flex flex-col gap-6">
      <h2 className="font-display font-bold text-[24px] text-[#423926]">People</h2>
      <p className="font-body text-[14px] text-[#596155] max-w-[720px]">
        To give someone team access, ask them to make an ordinary account on the website first. Then open their name here
        and choose Team. They&apos;ll see only the team pages, not owners&apos; private details, money or the rest of admin.
      </p>
      {loading && <p className="font-body text-[14px] text-[#596155]">Loading people…</p>}
      {error && <p className="font-body text-[14px] text-red-600">{error}</p>}
      {data && (
        <>
          <DataTable columns={columns} rows={data.data} rowKey={(u) => u.user_id} emptyMessage="Nobody yet." />
          <Pager page={data.pagination.page} totalPages={data.pagination.totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
