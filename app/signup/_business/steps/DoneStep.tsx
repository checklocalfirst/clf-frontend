import Link from "next/link";
import Notice from "@/components/listing/ui/Notice";
import { primaryButtonCls, secondaryLinkCls } from "@/components/listing/ui/StepActions";

/** The plan is set: on to submitting the listing, or to building it if they paid first. */
export default function DoneStep({ ready, syncPending }: { ready: boolean; syncPending: boolean }) {
  return (
    <div className="flex flex-col gap-5">
      {syncPending && (
        <Notice role="status">
          Your payment went through. If your dashboard still asks for payment, refresh the page.
        </Notice>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <Link href={ready ? "/dashboard/listing/review" : "/dashboard/listing"} className={primaryButtonCls}>
          {ready ? "Review and submit" : "Build your listing"}
        </Link>
        <Link href="/dashboard" className={`${secondaryLinkCls} text-center sm:text-left`}>
          Go to my dashboard
        </Link>
      </div>
    </div>
  );
}
