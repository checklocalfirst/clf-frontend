import Link from "next/link";
import Notice from "@/components/listing/ui/Notice";
import { primaryButtonCls, secondaryLinkCls } from "@/components/listing/ui/StepActions";
import { stepHref } from "@/lib/listing/steps";

/** "You're in": straight on to building the listing, already signed in. */
export default function DoneStep({ email, syncPending }: { email: string | null; syncPending: boolean }) {
  return (
    <div className="flex flex-col gap-5">
      {email && <p className="font-body text-[13px] text-[#596155]">You&apos;ll sign in with {email}.</p>}
      {syncPending && (
        <Notice role="status">
          Your payment went through. If your dashboard still asks for payment, refresh the page.
        </Notice>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <Link href={stepHref("about")} className={primaryButtonCls}>
          Build your listing
        </Link>
        <Link href="/dashboard" className={`${secondaryLinkCls} text-center sm:text-left`}>
          Go to my dashboard
        </Link>
      </div>
    </div>
  );
}
