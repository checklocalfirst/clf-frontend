"use client";

import Link from "next/link";
import { useState } from "react";
import DataTable, { type Column } from "@/components/dashboard/DataTable";
import { missingItemLabel, type IncompleteListing } from "@/lib/admin/needsAttention";
import { lastContactLabel } from "@/lib/team/listingsBoard";
import ContactHistoryDialog from "./ContactHistoryDialog";
import PremiumMark from "@/components/admin/PremiumMark";
import OutreachPanel from "./OutreachPanel";
import PercentBar from "./PercentBar";
import TimeAgo from "./TimeAgo";
import { RowCheckbox, SelectAllCheckbox, useSelection } from "./useSelection";

function ownerName(row: IncompleteListing): string {
  const name = [row.owner?.first_name, row.owner?.last_name].filter(Boolean).join(" ");
  return name || row.owner?.email || "No owner account";
}

/** Listings that aren't finished, with a "Finish your listing" email to chosen owners. */
export default function IncompleteListingsTab({ rows, onSent }: { rows: IncompleteListing[]; onSent: () => void }) {
  const selection = useSelection(rows.map((row) => row.business_id));
  const [historyOf, setHistoryOf] = useState<IncompleteListing | null>(null);

  const columns: Column<IncompleteListing>[] = [
    {
      key: "select",
      header: "Select",
      className: "w-[1%]",
      render: (row) => (
        <RowCheckbox
          label={`Select ${row.name}`}
          checked={selection.isSelected(row.business_id)}
          onChange={(on) => selection.toggle(row.business_id, on)}
        />
      ),
    },
    {
      key: "business",
      header: "Business",
      render: (row) => (
        <div className="flex flex-col">
          <span>
            <Link href={`/admin/businesses/${row.business_id}`} className="font-semibold text-[#2c4a34] underline">
              {row.name}
            </Link>
            <PremiumMark id={row.business_id} />
          </span>
          <span className="text-[12px] text-[#596155]">{ownerName(row)}</span>
        </div>
      ),
    },
    // Right after the business, so it's on screen at 390 px without scrolling the table.
    {
      key: "missing",
      header: "Missing",
      render: (row) => (row.missing.length ? row.missing.map(missingItemLabel).join(", ") : "Nothing required"),
    },
    { key: "percent", header: "Complete", render: (row) => <PercentBar percent={row.percent} /> },
    { key: "signin", header: "Last sign-in", render: (row) => <TimeAgo iso={row.last_sign_in_at} /> },
    // Any contact, not only this page's reminders: most owners were emailed by hand (Tessa, 2026-12-30).
    {
      key: "contact",
      header: "Last contact",
      render: (row) => (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`${row.name}'s contact history`}
          onClick={() => setHistoryOf(row)}
          className="text-left text-[#2c4a34] underline hover:text-[#253022] cursor-pointer"
        >
          {row.last_contact ? (
            <>
              {lastContactLabel(row.last_contact)}, <TimeAgo iso={row.last_contact.at} />
            </>
          ) : (
            "None yet"
          )}
        </button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <p className="font-body text-[14px] text-[#596155]">
        Owners who haven&apos;t finished their listing. The email lists what each one is missing, with a link to each
        step. Click a last contact to read everything that business has been sent, so nobody gets a reminder twice.
      </p>
      <SelectAllCheckbox
        total={rows.length}
        allSelected={selection.allSelected}
        someSelected={selection.someSelected}
        onChange={selection.setAll}
      />
      <DataTable columns={columns} rows={rows} rowKey={(row) => row.business_id} emptyMessage="Every listing is complete." />
      {historyOf && (
        <ContactHistoryDialog
          businessId={historyOf.business_id}
          businessName={historyOf.name}
          onClose={() => setHistoryOf(null)}
          onChanged={onSent}
        />
      )}
      <OutreachPanel
        audience={{ kind: "finish_listing", business_ids: selection.selected }}
        title="Send “Finish your listing”"
        recipient={{ one: "owner", many: "owners" }}
        nameFor={(id) => rows.find((row) => row.business_id === id)?.name ?? `Business #${id}`}
        onSent={() => {
          selection.clear();
          onSent();
        }}
      />
    </div>
  );
}
