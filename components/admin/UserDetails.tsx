import Link from "next/link";
import { ACCOUNT_TYPE_LABELS, type AdminUserDetail } from "@/lib/admin/users";
import { formatDate } from "@/lib/dates";
import { formatPhone } from "@/lib/normalize";
import PremiumMark from "@/components/admin/PremiumMark";

const linkClass = "text-[#2c4a34] underline hover:text-[#253022]";

/**
 * The facts on the admin user page. The phone reads the way the site shows phones,
 * "(775) 555-0142", and the account type names the business the person owns, linked to
 * its admin page: "Business owner · owns Basin Bike Repair", or "Admin · owns …" for an
 * admin who also runs a business. Dates read "Dec 7, 2026", on Reno's calendar.
 */
export default function UserDetails({ user }: { user: AdminUserDetail }) {
  const businesses = user.businesses ?? [];
  return (
    <dl className="flex flex-col gap-2 font-body text-[14px] text-[#596155]">
      <div className="flex justify-between gap-4">
        <dt>Email</dt>
        <dd className="text-[#423926] text-right break-all">{user.email}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt>Phone</dt>
        <dd className="text-[#423926] text-right">{user.phone ? formatPhone(user.phone) : "—"}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt>Account type</dt>
        <dd className="text-[#423926] text-right">
          {ACCOUNT_TYPE_LABELS[user.account_type] ?? user.account_type}
          {businesses.length > 0 && (
            <>
              {" · owns "}
              {businesses.map((business, i) => (
                <span key={business.id}>
                  {i > 0 && ", "}
                  <Link href={`/admin/businesses/${business.id}`} className={linkClass}>
                    {business.name}
                  </Link>
                  <PremiumMark id={business.id} />
                </span>
              ))}
            </>
          )}
        </dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt>Joined</dt>
        <dd className="text-[#423926] text-right">{formatDate(user.created_at)}</dd>
      </div>
    </dl>
  );
}
