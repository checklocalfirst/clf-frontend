"use client";

import Link from "next/link";
import DataTable, { type Column } from "@/components/dashboard/DataTable";
import type { ReadyForReview } from "@/lib/admin/needsAttention";
import TimeAgo from "./TimeAgo";

const columns: Column<ReadyForReview>[] = [
  {
    key: "business",
    header: "Business",
    render: (row) => (
      <Link href={`/admin/businesses/${row.business_id}`} className="font-semibold text-[#2c4a34] underline">
        {row.name}
      </Link>
    ),
  },
  { key: "submitted", header: "Submitted", render: (row) => <TimeAgo iso={row.listing_submitted_at} /> },
  {
    key: "photos",
    header: "Photos",
    render: (row) => (
      <Link href={`/admin/businesses/${row.business_id}/photos`} className="text-[#2c4a34] underline">
        Photos<span className="sr-only"> for {row.name}</span>
      </Link>
    ),
  },
];

/** Listings the owner has submitted. They're approved, or sent back, on the Reviews page. */
export default function ReadyForReviewTab({ rows }: { rows: ReadyForReview[] }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="font-body text-[14px] text-[#596155]">
        Owners submitted these for review. Approve them, or send them back with a note, on the{" "}
        <Link href="/admin/reviews?type=listings" className="font-semibold text-[#2c4a34] underline">
          Reviews page
        </Link>
        .
      </p>
      <DataTable columns={columns} rows={rows} rowKey={(row) => row.business_id} emptyMessage="Nothing is waiting for review." />
    </div>
  );
}
