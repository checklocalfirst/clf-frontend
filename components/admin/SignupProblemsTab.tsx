"use client";

import Link from "next/link";
import DataTable, { type Column } from "@/components/dashboard/DataTable";
import {
  DUPLICATE_WARNING,
  SIGNUP_PROBLEM_GROUPS,
  startedCheckout,
  stripeCustomerUrl,
  type SignupProblem,
  type SignupProblemGroup,
} from "@/lib/admin/signupProblems";
import PremiumMark from "@/components/admin/PremiumMark";
import OutreachPanel from "./OutreachPanel";
import TimeAgo from "./TimeAgo";
import { RowCheckbox, SelectAllCheckbox, useSelection } from "./useSelection";

// For a kind the API adds before this page knows about it: shown, never emailed.
const OTHER_GROUP: Omit<SignupProblemGroup, "kind"> = {
  title: "Other",
  description: "A kind of problem this page doesn't recognise yet. Check these in Stripe.",
  tone: "neutral",
  canEmail: false,
};

const TONE: Record<SignupProblemGroup["tone"], string> = {
  danger: "border-red-300 bg-red-50",
  warning: "border-amber-300 bg-amber-50",
  neutral: "border-[#dbe0d9] bg-[#faf8f5]",
};

function StripeLink({ customerId }: { customerId: string | null }) {
  if (!customerId) return <span className="text-[#596155]">No customer</span>;
  return (
    <a href={stripeCustomerUrl(customerId)} target="_blank" rel="noopener noreferrer" className="text-[#2c4a34] underline">
      Open in Stripe<span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

// Plan, attempts and last attempt only mean something once checkout was started. Accounts
// that never got that far say so, with when the account was made, instead of "Unknown".
const checkoutColumns: Column<SignupProblem>[] = [
  { key: "plan", header: "Plan", render: (row) => row.plan ?? "Unknown" },
  { key: "attempts", header: "Attempts", render: (row) => row.attempts },
  { key: "last", header: "Last attempt", render: (row) => <TimeAgo iso={row.last_attempt_at} fallback="Unknown" /> },
];
const noCheckoutColumns: Column<SignupProblem>[] = [
  { key: "checkout", header: "Checkout", render: () => <span className="text-[#596155]">No checkout started</span> },
  { key: "since", header: "Account made", render: (row) => <TimeAgo iso={row.awaiting_since} fallback="Unknown" /> },
];

function baseColumns(rows: readonly SignupProblem[]): Column<SignupProblem>[] {
  return [
    {
      key: "who",
      header: "Person",
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-semibold">{row.name || "No name"}</span>
          <span className="text-[12px] text-[#596155]">{row.email}</span>
        </div>
      ),
    },
    ...(rows.some(startedCheckout) ? checkoutColumns : noCheckoutColumns),
    {
      key: "account",
      header: "Account",
      render: (row) =>
        row.business ? (
          <>
            <Link href={`/admin/businesses/${row.business.id}`} className="text-[#2c4a34] underline">
              {row.business.name}
            </Link>
            <PremiumMark id={row.business.id} />
          </>
        ) : (
          <span className="text-[#596155]">{row.user_id ? "Account, no business" : "No account"}</span>
        ),
    },
    { key: "stripe", header: "Stripe", render: (row) => <StripeLink customerId={row.customer_id} /> },
  ];
}

/**
 * Signup problems grouped by kind, most urgent first. Possible double charges are flagged
 * in red with no email action; only people who haven't paid can be sent "finish signing up".
 * Laid out like the other Needs attention tabs: what it is, Select all, the rows, then the email.
 */
export function SignupProblemsList({ rows, onSent }: { rows: SignupProblem[]; onSent: () => void }) {
  const known = new Set(SIGNUP_PROBLEM_GROUPS.map((g) => g.kind));
  const groups = [
    ...SIGNUP_PROBLEM_GROUPS.map((group) => ({ group, rows: rows.filter((r) => r.kind === group.kind) })),
    { group: { ...OTHER_GROUP, kind: "other" }, rows: rows.filter((r) => !known.has(r.kind)) },
  ].filter((g) => g.rows.length > 0);

  const emailable = [
    ...new Set(rows.filter((r) => SIGNUP_PROBLEM_GROUPS.find((g) => g.kind === r.kind)?.canEmail).map((r) => r.email)),
  ];
  const selection = useSelection(emailable);

  if (rows.length === 0) {
    return (
      <p className="rounded-[16px] border border-[#dbe0d9] bg-white p-8 text-center font-body text-[14px] text-[#596155]">
        No signup problems in the last 180 days.
      </p>
    );
  }

  const selectColumn: Column<SignupProblem> = {
    key: "select",
    header: "Select",
    className: "w-[1%]",
    render: (row) => (
      <RowCheckbox
        label={`Select ${row.name || row.email}`}
        checked={selection.isSelected(row.email)}
        onChange={(on) => selection.toggle(row.email, on)}
      />
    ),
  };
  const duplicateColumn: Column<SignupProblem> = {
    key: "check",
    header: "Action",
    render: () => <span className="font-semibold text-red-700">{DUPLICATE_WARNING}</span>,
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="font-body text-[14px] text-[#596155]">
        People who started signing up in the last 180 days and didn&apos;t finish, found in Stripe. Only people who
        haven&apos;t paid can be sent &ldquo;finish signing up&rdquo;.
      </p>
      {emailable.length > 0 && (
        <SelectAllCheckbox
          total={emailable.length}
          allSelected={selection.allSelected}
          someSelected={selection.someSelected}
          onChange={selection.setAll}
        />
      )}
      {groups.map(({ group, rows: groupRows }) => {
        const headingId = `signup-${group.kind}`;
        const columns = [
          ...(group.canEmail ? [selectColumn] : []),
          ...baseColumns(groupRows),
          ...(group.kind === "duplicate_active" ? [duplicateColumn] : []),
        ];
        return (
          <section
            key={group.kind}
            aria-labelledby={headingId}
            className={`flex flex-col gap-3 rounded-[16px] border p-4 ${TONE[group.tone]}`}
          >
            <div>
              <h3
                id={headingId}
                className={`font-display text-[17px] font-bold ${group.tone === "danger" ? "text-red-700" : "text-[#423926]"}`}
              >
                {group.title} ({groupRows.length})
              </h3>
              <p className="font-body text-[13px] text-[#423926]">{group.description}</p>
            </div>
            <DataTable columns={columns} rows={groupRows} rowKey={(row) => row.customer_id ?? row.email} />
          </section>
        );
      })}

      {emailable.length > 0 && (
        <OutreachPanel
          audience={{ kind: "finish_signup", emails: selection.selected }}
          title="Send “finish signing up”"
          recipient={{ one: "person", many: "people" }}
          nameFor={(id) => rows.find((r) => r.email === id)?.name || String(id)}
          onSent={() => {
            selection.clear();
            onSent();
          }}
        />
      )}
    </div>
  );
}

/**
 * The tab's panel. Its data is loaded by NeedsAttentionView (so the tab label can show the
 * count); the API reads Stripe for it, which can take a few seconds the first time.
 */
export default function SignupProblemsTab({
  data,
  loading,
  error,
  refetch,
}: {
  data: SignupProblem[] | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}) {
  if (loading && !data) {
    return <p className="font-body text-[14px] text-[#596155]">Checking Stripe. This can take a few seconds…</p>;
  }
  if (error) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 font-body text-[14px] text-red-700">
        <span>{error}</span>
        <button type="button" onClick={refetch} className="underline cursor-pointer">
          Try again
        </button>
      </div>
    );
  }
  return <SignupProblemsList rows={data ?? []} onSent={refetch} />;
}
