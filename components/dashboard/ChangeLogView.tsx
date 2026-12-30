"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useApiResource } from "@/lib/useApiResource";
import {
  CHANGE_ACTIONS,
  getBusinessChangeLog,
  getChangeLog,
  type ChangeAction,
  type ChangeActorRole,
  type ChangeLogEntry,
} from "@/lib/admin/changeLog";
import {
  ACTION_LABELS,
  entryTitle,
  fieldLabel,
  formatChangeValue,
  hoursChanges,
  isEmptyValue,
  listChanges,
  listedChanges,
  type ChangeValueNames,
} from "@/lib/admin/changeLabels";
import { getCategories, type Category } from "@/lib/directory";
import FormField from "@/components/FormField";
import Pager from "@/components/dashboard/Pager";
import PremiumMark from "@/components/admin/PremiumMark";

const ROLE_STYLES: Record<ChangeActorRole, string> = {
  owner: "bg-[#e7ede4] text-[#2c4a34]",
  admin: "bg-[#f3e6dc] text-[#9a4a26]",
  system: "bg-[#ecebe6] text-[#596155]",
};

const NO_NAMES: ChangeValueNames = { categories: new Map() };

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function ChangeRow({
  action,
  field,
  from,
  to,
  names,
}: {
  action: string;
  field: string;
  from: unknown;
  to: unknown;
  names: ChangeValueNames;
}) {
  const label = fieldLabel(field, action);
  const isHours = field === "hours";
  const isList = Array.isArray(from) || Array.isArray(to);
  const isObject = !isList && [from, to].some((v) => v !== null && typeof v === "object");

  if (isHours || isList || isObject) {
    const summary = isHours ? hoursChanges(from, to) : isList ? [listChanges(field, from, to)] : ["Changed"];
    return (
      <li className="font-body text-[13px] text-[#423926] break-words">
        <span className="font-semibold">{label}:</span>{" "}
        {summary.length === 0 ? "no visible change" : summary.length === 1 ? summary[0] : null}
        {summary.length > 1 && (
          <ul className="ml-4 list-disc text-[12px] text-[#596155]">
            {summary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
        {isObject && (
          <details className="mt-1">
            <summary className="font-body text-[12px] text-[#b7a78c] cursor-pointer w-fit">Before / after</summary>
            <div className="grid sm:grid-cols-2 gap-2 mt-2">
              {(["Before", "After"] as const).map((heading, i) => (
                <div key={heading} className="min-w-0">
                  <p className="font-display font-bold text-[10px] text-[#b7a78c] uppercase tracking-widest">{heading}</p>
                  <pre className="font-mono text-[11px] text-[#423926] bg-[#faf8f5] border border-[#dbe0d9] rounded-[8px] p-2 overflow-x-auto whitespace-pre-wrap break-words">
                    {isEmptyValue(i === 0 ? from : to) ? "(empty)" : JSON.stringify(i === 0 ? from : to, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          </details>
        )}
      </li>
    );
  }

  const before = formatChangeValue(field, from, names);
  const after = formatChangeValue(field, to, names);
  return (
    <li className="font-body text-[13px] text-[#423926] break-words">
      <span className="font-semibold">{label}:</span>{" "}
      {!before ? (
        <>set to {after}</>
      ) : !after ? (
        <>
          cleared <span className="text-[#596155]">(was {before})</span>
        </>
      ) : (
        <>
          <span className="text-[#596155]">{before}</span> <span className="text-[#b7a78c]">→</span> {after}
        </>
      )}
    </li>
  );
}

function EntryCard({ entry, showBusiness, names }: { entry: ChangeLogEntry; showBusiness: boolean; names: ChangeValueNames }) {
  const changes = listedChanges(entry.action, entry.changes);

  return (
    <div className="bg-white border border-[#dbe0d9] rounded-[12px] p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-display font-bold text-[14px] text-[#253022]">{entryTitle(entry.action, entry.changes)}</span>
        <span
          className={`px-2 py-[2px] rounded-full font-display font-bold text-[10px] uppercase tracking-wide ${ROLE_STYLES[entry.actor_role] ?? ROLE_STYLES.system}`}
        >
          {entry.actor_role}
        </span>
        {showBusiness &&
          (entry.business_id != null ? (
            <span>
              <Link
                href={`/admin/businesses/${entry.business_id}`}
                className="font-body text-[13px] text-[#2c4a34] underline hover:text-[#253022]"
              >
                {entry.business_name}
              </Link>
              <PremiumMark id={entry.business_id} />
            </span>
          ) : (
            <span className="font-body text-[13px] text-[#596155]">
              {entry.business_name} <span className="text-[#b7a78c]">(deleted)</span>
            </span>
          ))}
        <span className="font-body text-[12px] text-[#b7a78c] ml-auto">{formatDate(entry.created_at)}</span>
      </div>
      {changes.length > 0 && (
        <ul className="flex flex-col gap-1">
          {changes.map(([field, change]) => (
            <ChangeRow key={field} action={entry.action} field={field} from={change?.from} to={change?.to} names={names} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Paged, filterable business change log — site-wide, or for one business when `businessId` is set. */
export default function ChangeLogView({ businessId }: { businessId?: number }) {
  const [page, setPage] = useState(1);
  const [role, setRole] = useState<ChangeActorRole | "">("");
  const [action, setAction] = useState<ChangeAction | "">("");

  const filters = { page, limit: 20, actor_role: role || undefined, action: action || undefined };
  const { data, loading, error } = useApiResource(
    (t) => (businessId != null ? getBusinessChangeLog(t, businessId, filters) : getChangeLog(t, filters)),
    [businessId, page, role, action]
  );
  // The log stores category ids; show their names. Until this loads, ids read "Category #4".
  const { data: categories } = useApiResource<Category[]>(() => getCategories());
  const names = useMemo<ChangeValueNames>(
    () => (categories ? { categories: new Map(categories.map((c) => [c.id, c.name])) } : NO_NAMES),
    [categories]
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <FormField
          label="Who"
          id="change_log_role"
          as="select"
          value={role}
          onChange={(e) => {
            setRole(e.target.value as ChangeActorRole | "");
            setPage(1);
          }}
          className="sm:w-48"
        >
          <option value="">Everyone</option>
          <option value="owner">Owner</option>
          <option value="admin">Admin</option>
          <option value="system">System</option>
        </FormField>
        <FormField
          label="What"
          id="change_log_action"
          as="select"
          value={action}
          onChange={(e) => {
            setAction(e.target.value as ChangeAction | "");
            setPage(1);
          }}
          className="sm:w-64"
        >
          <option value="">All changes</option>
          {CHANGE_ACTIONS.map((a) => (
            <option key={a} value={a}>
              {ACTION_LABELS[a]}
            </option>
          ))}
        </FormField>
      </div>

      {loading && <p className="font-body text-[14px] text-[#596155]">Loading activity…</p>}
      {error && <p className="font-body text-[14px] text-red-600">{error}</p>}

      {data && (
        <>
          {data.data.length === 0 ? (
            <div className="bg-white border border-[#dbe0d9] rounded-[16px] p-8 text-center">
              <p className="font-body text-[14px] text-[#596155]">No activity matches these filters.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {data.data.map((entry) => (
                <EntryCard key={entry.id} entry={entry} showBusiness={businessId == null} names={names} />
              ))}
            </div>
          )}
          <Pager page={page} totalPages={data.pagination.totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
