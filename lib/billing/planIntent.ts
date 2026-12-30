import { readDraft, writeDraft } from "@/lib/useFormDraft";
import { isPlan, type Plan } from "./plans";

/**
 * The plan someone picked on the membership page, kept in this tab so signup's plan step
 * opens on it: whoever pressed "Sign up for Basic" shouldn't find Premium selected.
 */
const KEY = "plan-intent";

export function savePlanIntent(plan: Plan): void {
  writeDraft(KEY, { plan });
}

export function readPlanIntent(): Plan | null {
  const plan = readDraft(KEY)?.plan;
  return isPlan(plan) ? plan : null;
}
