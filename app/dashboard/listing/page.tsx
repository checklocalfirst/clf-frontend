"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import { nextUnfinishedStep, stepHref } from "@/lib/listing/steps";
import { readOwnerListing } from "@/lib/listing/types";

/** /dashboard/listing: picks up where the owner left off ("Continue setup"). */
export default function ListingIndexPage() {
  const router = useRouter();
  const { business } = useBusiness();
  const target = stepHref(nextUnfinishedStep(readOwnerListing(business)));

  // replace, so Back from the step returns to wherever they came from, not here.
  useEffect(() => router.replace(target), [router, target]);

  return (
    <p className="font-body text-[14px] text-[#596155]" role="status">
      Opening your listing… <Link href={target} className="underline">Continue</Link>
    </p>
  );
}
