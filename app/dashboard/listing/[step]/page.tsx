import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ListingWizard from "@/components/listing/wizard/ListingWizard";
import { isStepKey, STEP_KEYS, STEPS } from "@/lib/listing/steps";

type Props = { params: Promise<{ step: string }> };

// Every step is known at build time; any other /dashboard/listing/<x> is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return STEP_KEYS.map((step) => ({ step }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { step } = await params;
  return { title: isStepKey(step) ? `${STEPS[step].label} | Build your listing` : "Build your listing" };
}

/** /dashboard/listing/<step>: one screen of "Build your listing". */
export default async function ListingStepPage({ params }: Props) {
  const { step } = await params;
  if (!isStepKey(step)) notFound();
  return <ListingWizard step={step} />;
}
