import type { AccountType, Session } from "./session";

/**
 * Which dashboards a signed-in person can use, in one place for the header menu and the
 * route gate. Most people have one. An admin who also owns a business has two: the admin
 * dashboard and the business dashboard for their own business.
 */

type Who = Pick<Session, "accountType" | "ownsBusiness">;

/** Full names, used in the account menu. */
export const ACCOUNT_LABEL: Record<AccountType, string> = {
  admin: "Admin Dashboard",
  business: "Business Dashboard",
  user: "My Account",
};

/** Where each account type's own dashboard lives. */
export function accountHomeFor(accountType: AccountType): string {
  if (accountType === "business") return "/dashboard";
  if (accountType === "admin") return "/admin";
  return "/account";
}

/** Business accounts, and admins who own a business, can use the business dashboard. */
export function canUseBusinessDashboard(who: Who): boolean {
  return who.accountType === "business" || (who.accountType === "admin" && who.ownsBusiness === true);
}

/** The dashboards to offer in the account menu, the person's own home first. */
export function accountLinks(who: Who): { href: string; label: string }[] {
  const links = [{ href: accountHomeFor(who.accountType), label: ACCOUNT_LABEL[who.accountType] }];
  if (who.accountType === "admin" && canUseBusinessDashboard(who)) {
    links.push({ href: accountHomeFor("business"), label: ACCOUNT_LABEL.business });
  }
  return links;
}
