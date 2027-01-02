"use client";

import Banner from "@/components/admin/look/Banner";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Pager from "@/components/dashboard/Pager";
import { LoadError } from "@/components/team/social/shared";
import { businessStage, getPeopleCounts, listAdminUsers, PEOPLE_GROUPS, type ListedUser, type PeopleGroup } from "@/lib/admin/users";
import { formatDate } from "@/lib/dates";
import { useApiResource } from "@/lib/useApiResource";
import PremiumMark from "./PremiumMark";

const COLUMNS = "md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_170px] md:items-center md:gap-6";
/** Members and free accounts have nothing to say in a column of their own. */
const COLUMNS_SHORT = "md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_170px] md:items-center md:gap-6";
const quiet = "font-body text-[14px] text-[#596155]";
const linkClass = "text-[#2c4a34] underline hover:text-[#253022]";

/**
 * Everyone with an account, one group at a time (Tessa, 2026-12-30): business owners, local
 * members, free accounts, and the team. The group and page are kept in the address, so coming
 * back from a person lands on the same list.
 */
export default function PeopleView() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const current = PEOPLE_GROUPS.find(({ group }) => group === params.get("group")) ?? PEOPLE_GROUPS[0];
  const { group, title, about } = current;
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  const counts = useApiResource(getPeopleCounts);
  // Kept with its group, so one group's people never show under another's heading.
  const { data, error, refetch } = useApiResource(async (token) => ({ group, ...(await listAdminUsers(token, { page, limit: 20, group })) }), [group, page]);
  const people = data?.group === group ? data : null;

  function show(next: PeopleGroup, nextPage = 1) {
    const query = new URLSearchParams({ group: next });
    if (nextPage > 1) query.set("page", String(nextPage));
    router.replace(`${pathname}?${query}`, { scroll: false });
  }

  const middle = group === "owners" ? "Business" : group === "team" ? "Access" : null;
  const columns = middle ? COLUMNS : COLUMNS_SHORT;

  return (
    <div className="flex flex-col gap-6">
      <Banner compact title="People" script="The neighbors behind all of this." photos={["/home/neighbors.jpg"]} photoPosition="50% 40%" />
      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        {PEOPLE_GROUPS.map((item) => (
          <button
            key={item.group}
            type="button"
            aria-pressed={item.group === group}
            onClick={() => show(item.group)}
            className={`rounded-full border px-5 py-2 font-body font-semibold text-[14px] cursor-pointer transition-colors ${
              item.group === group ? "border-[#2c4a34] bg-[#2c4a34] text-white" : "border-[#dbe0d9] bg-white text-[#253022] hover:border-[#2c4a34]"
            }`}
          >
            {item.title}
            {counts.data && ` (${counts.data[item.group]})`}
          </button>
        ))}
      </div>
      <p className={`${quiet} max-w-[900px]`}>{about}</p>

      {error && <LoadError message={error} retry={refetch} />}
      {!people && !error && <p className={quiet}>Loading people…</p>}
      {people?.data.length === 0 && (
        <p className="rounded-[16px] border border-[#dbe0d9] bg-white px-6 py-8 font-body text-[15px] text-[#596155]">Nobody yet.</p>
      )}
      {people && people.data.length > 0 && (
        <div className="overflow-hidden rounded-[16px] border border-[#dbe0d9] bg-white">
          <div aria-hidden className={`hidden border-b border-[#dbe0d9] px-6 py-3 font-body font-semibold text-[13px] text-[#7a6a4d] ${columns}`}>
            <span>Name</span>
            {middle && <span>{middle}</span>}
            <span>Email</span>
            <span>{group === "members" ? "Member since" : "Joined"}</span>
          </div>
          <ul aria-label={title}>
            {people.data.map((person) => (
              <Person key={person.user_id} person={person} group={group} columns={columns} />
            ))}
          </ul>
        </div>
      )}
      {people && <Pager page={people.pagination.page} totalPages={people.pagination.totalPages} onPageChange={(next) => show(group, next)} />}
    </div>
  );
}

function Person({ person, group, columns }: { person: ListedUser; group: PeopleGroup; columns: string }) {
  const name = `${person.first_name} ${person.last_name}`.trim() || person.email;
  const joined = formatDate(person.created_at);
  return (
    <li className={`flex flex-col gap-1 border-b border-[#ecece6] px-4 py-4 font-body text-[14px] text-[#423926] last:border-b-0 md:px-6 ${columns}`}>
      <div className="min-w-0">
        <Link href={`/admin/users/${person.user_id}`} className="font-display font-bold text-[16px] text-[#253022] hover:underline">
          {name}
        </Link>
        {/* An owner whose account was never set up as one: say so, wherever they're listed. */}
        {group !== "owners" && <Businesses person={person} before="Owns " />}
      </div>
      {group === "owners" && (person.businesses?.length ? <Businesses person={person} /> : <p className="text-[#596155]">No business yet</p>)}
      {group === "team" && <p>{person.account_type === "admin" ? "Admin: sees everything" : "Team: sees the team pages"}</p>}
      <a href={`mailto:${person.email}`} className={`${linkClass} min-w-0 break-words`}>
        {person.email}
      </a>
      <p className="text-[#596155]">
        <span className="md:sr-only">{group === "members" && person.premium_since ? "Member since " : group === "members" ? "" : "Joined "}</span>
        {group === "members" ? (person.premium_since ? formatDate(person.premium_since) : `Joined ${joined}`) : joined}
      </p>
    </li>
  );
}

function Businesses({ person, before = "" }: { person: ListedUser; before?: string }) {
  return person.businesses?.map((business) => (
    <p key={business.id} className="min-w-0">
      {before}
      <Link href={`/admin/businesses/${business.id}`} className={linkClass}>
        {business.name}
      </Link>
      <PremiumMark id={business.id} />
      <span className="text-[#596155] md:block">
        <span className="md:hidden">, </span>
        {businessStage(business)}
      </span>
    </p>
  ));
}
