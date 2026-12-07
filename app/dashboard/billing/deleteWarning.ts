/**
 * What deleting a business takes with it, as the confirm dialog and the Danger Zone say
 * it. The API keeps the login of an admin, and of someone who owns another business
 * (DELETE /businesses/:slug answers `account_deleted`).
 */
export function deleteWarning(name: string, isAdmin: boolean): string {
  const login = isAdmin ? "Your admin login stays." : "Your login is deleted too, unless you own another business.";
  return `This permanently deletes "${name}" and its services, photos and discounts. ${login} This can't be undone.`;
}
