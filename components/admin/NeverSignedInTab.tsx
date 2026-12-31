"use client";

import Link from "next/link";
import DataTable, { type Column } from "@/components/dashboard/DataTable";
import type { NeverSignedIn } from "@/lib/admin/needsAttention";
import PremiumMark from "@/components/admin/PremiumMark";
import OutreachPanel from "./OutreachPanel";
import TimeAgo from "./TimeAgo";
import { RowCheckbox, SelectAllCheckbox, useSelection } from "./useSelection";

/**
 * Owners with an account who have never signed in (mostly accounts made before
 * self-serve signup). The sign-in link email lets them set a password.
 */
export default function NeverSignedInTab({ rows, onSent }: { rows: NeverSignedIn[]; onSent: () => void }) {
  const selection = useSelection(rows.map((row) => row.user_id));

  const columns: Column<NeverSignedIn>[] = [
    {
      key: "select",
      header: "Select",
      className: "w-[1%]",
      render: (row) => (
        <RowCheckbox
          label={`Select ${row.email}`}
          checked={selection.isSelected(row.user_id)}
          onChange={(on) => selection.toggle(row.user_id, on)}
        />
      ),
    },
    { key: "email", header: "Owner", render: (row) => row.email },
    {
      key: "business",
      header: "Business",
      render: (row) =>
        row.business_id ? (
          <>
            <Link href={`/admin/businesses/${row.business_id}`} className="text-[#2c4a34] underline">
              {row.business_name ?? `Business #${row.business_id}`}
            </Link>
            <PremiumMark id={row.business_id} />
          </>
        ) : (
          <span className="text-[#596155]">None</span>
        ),
    },
    { key: "created", header: "Account made", render: (row) => <TimeAgo iso={row.created_at} /> },
    { key: "link", header: "Last link sent", render: (row) => <TimeAgo iso={row.last_link_sent_at} fallback="None yet" /> },
  ];

  return (
    <div className="flex flex-col gap-4">
      <p className="font-body text-[14px] text-[#596155]">
        Owners who have an account but have never signed in. The email has a link and a code to set up their sign-in.
      </p>
      <SelectAllCheckbox
        total={rows.length}
        allSelected={selection.allSelected}
        someSelected={selection.someSelected}
        onChange={selection.setAll}
      />
      <DataTable columns={columns} rows={rows} rowKey={(row) => row.user_id} emptyMessage="Every owner has signed in." />
      <OutreachPanel
        audience={{ kind: "sign_in_link", user_ids: selection.selected }}
        title="Send sign-in link"
        recipient={{ one: "owner", many: "owners" }}
        nameFor={(id) => rows.find((row) => row.user_id === id)?.business_name ?? String(id)}
        onSent={() => {
          selection.clear();
          onSent();
        }}
      />
    </div>
  );
}
