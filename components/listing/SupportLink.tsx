/** Where owners reach our team. The terms and privacy pages list the same address. */
export const SUPPORT_EMAIL = "checklocalfirst@gmail.com";

/** A mailto link to our team, for screens where the owner can't fix things alone. */
export default function SupportLink({
  subject,
  children = SUPPORT_EMAIL,
  className = "underline font-semibold",
}: {
  subject?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const href = `mailto:${SUPPORT_EMAIL}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}
