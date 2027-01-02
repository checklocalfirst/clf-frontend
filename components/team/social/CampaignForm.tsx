"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import { dashedCard, lookText, lookTitle, pillPrimary } from "@/components/admin/look/styles";
import { useAuth, useToken } from "@/lib/auth";
import { campaignWeeks, createCampaign, deleteCampaign, GOAL_LABELS, updateCampaign, type Campaign, type GoalKind } from "@/lib/team/campaigns";
import { addDays, isDay } from "@/lib/team/socialPlanner";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { campaignHref, weekName } from "./campaignParts";
import { linkClass, plannerHref } from "./shared";

const FIELDS = { name: "What's the big idea?", tagline: "A short line to go under it (optional)", starts_on: "First day", ends_on: "Last day" };
const MAX_GOALS = 4;
/** The API's limit: three months. */
const MAX_WEEKS = 14;

const GOAL_KINDS: Record<GoalKind, string> = { accounts: "New local accounts (counted for you)", listings: "New live listings (counted for you)", other: "Something we count ourselves" };

interface GoalRow {
  kind: GoalKind;
  label: string;
  target: string;
  count: number;
}

/** Starts or changes a campaign. Only the name is needed; the rest can come later. */
export default function CampaignForm({ campaign, month }: { campaign: Campaign | null; month: string }) {
  const token = useToken();
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const form = useFormSubmit({ idPrefix: "campaign-", fields: FIELDS });
  const [name, setName] = useState(campaign?.name ?? "");
  const [tagline, setTagline] = useState(campaign?.tagline ?? "");
  const [startsOn, setStartsOn] = useState(campaign?.starts_on ?? "");
  const [endsOn, setEndsOn] = useState(campaign?.ends_on ?? "");
  const [themes, setThemes] = useState<string[]>(campaign?.week_themes ?? []);
  const [goals, setGoals] = useState<GoalRow[]>(campaign?.goals.map((goal) => ({ ...goal, target: String(goal.target) })) ?? []);
  const weeks = isDay(startsOn) && isDay(endsOn) ? campaignWeeks({ starts_on: startsOn, ends_on: endsOn, week_themes: themes }).slice(0, MAX_WEEKS) : [];
  const setGoal = (index: number, change: Partial<GoalRow>) => setGoals(goals.map((goal, i) => (i === index ? { ...goal, ...change } : goal)));

  async function save() {
    if (!token) return;
    const input = {
      name,
      tagline: tagline.trim() || null,
      starts_on: startsOn || null,
      ends_on: endsOn || null,
      week_themes: weeks.map(({ theme }) => theme),
      goals: goals.map(({ kind, label, target, count }) => ({ kind, label: kind === "other" ? label : GOAL_LABELS[kind], target: Number(target), count: kind === "other" ? count : 0 })),
    };
    const saved = campaign ? await updateCampaign(token, campaign.id, campaign.version, input) : await createCampaign(token, input);
    toast.success(campaign ? "Campaign saved." : "Your campaign is started!");
    router.replace(campaignHref(saved.id, month));
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(save)} className="flex max-w-[760px] flex-col gap-8">
      <div>
        <h2 className={lookTitle}>{campaign ? "Edit the Campaign" : "Start a Campaign"}</h2>
        {!campaign && <p className={lookText}>Only the name is needed to start. Everything else can come later.</p>}
      </div>
      <ErrorSummary {...form.summary} />
      <div className="flex flex-col gap-5">
        <FormField label={FIELDS.name} {...form.field("name")} value={name} maxLength={80} placeholder="Name it" onChange={(e) => setName(e.target.value)} />
        <FormField label={FIELDS.tagline} {...form.field("tagline")} value={tagline} maxLength={80} placeholder="Check Local First." onChange={(e) => setTagline(e.target.value)} />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField label={FIELDS.starts_on} type="date" {...form.field("starts_on")} value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
          <FormField label={FIELDS.ends_on} type="date" min={startsOn || undefined} {...form.field("ends_on")} value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
        </div>
      </div>

      {weeks.length > 0 && (
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-3 font-body font-bold text-[18px] text-[#253022]">What&apos;s each week about? (optional)</legend>
          {weeks.map(({ sunday }, i) => (
            <FormField key={sunday} id={`campaign-week-${i}`} label={`Week ${i + 1}, ${weekName(sunday, addDays(sunday, 6))}`} value={themes[i] ?? ""} maxLength={80} onChange={(e) => setThemes(weeks.map((week, j) => (j === i ? e.target.value : (themes[j] ?? ""))))} />
          ))}
        </fieldset>
      )}

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 font-body font-bold text-[18px] text-[#253022]">What are our goals? (optional)</legend>
        {goals.map((goal, i) => (
          <div key={i} className="grid grid-cols-1 gap-4 rounded-[18px] border border-[#ebe4d0] bg-white p-5 sm:grid-cols-[120px_1fr]">
            <FormField label="How many" id={`goal-${i}-target`} type="number" min={1} inputMode="numeric" value={goal.target} onChange={(e) => setGoal(i, { target: e.target.value })} />
            <FormField as="select" label="Of what" id={`goal-${i}-kind`} value={goal.kind} onChange={(e) => setGoal(i, { kind: e.target.value as GoalKind })}>
              {(Object.keys(GOAL_KINDS) as GoalKind[]).map((kind) => (
                <option key={kind} value={kind}>
                  {GOAL_KINDS[kind]}
                </option>
              ))}
            </FormField>
            {goal.kind === "other" && (
              <FormField label="What we're counting" id={`goal-${i}-label`} value={goal.label} maxLength={60} placeholder="pieces of feedback" onChange={(e) => setGoal(i, { label: e.target.value })} className="sm:col-span-2" />
            )}
            <button type="button" onClick={() => setGoals(goals.filter((_, j) => j !== i))} className={`${linkClass} w-fit cursor-pointer font-body text-[14px] sm:col-span-2`}>
              Remove this goal
            </button>
          </div>
        ))}
        {goals.length < MAX_GOALS && (
          <button type="button" onClick={() => setGoals([...goals, { kind: goals.length === 0 ? "accounts" : "other", label: "", target: "", count: 0 }])} className={`${dashedCard} cursor-pointer px-5 py-4 text-left font-body font-semibold text-[16px] text-[#2c4a34]`}>
            + Add a goal
          </button>
        )}
      </fieldset>

      <div className="flex flex-wrap items-center gap-5 font-body text-[15px]">
        <button type="submit" disabled={form.submitting} className={pillPrimary}>
          {campaign ? "Save the Campaign" : "Start the Campaign"}
        </button>
        <Link href={campaign ? campaignHref(campaign.id, month) : plannerHref(month)} className={linkClass}>
          Cancel
        </Link>
        {campaign && user?.accountType === "admin" && (
          <button
            type="button"
            onClick={() =>
              confirm.ask({
                title: "Delete this campaign?",
                body: "Its goals and the ideas in the jar go away. Its posts stay on the calendar, and its jobs stay on people's lists.",
                confirmLabel: "Delete",
                onConfirm: async () => {
                  if (!token) return;
                  await deleteCampaign(token, campaign.id);
                  toast.success("Campaign deleted.");
                  router.replace(plannerHref(month));
                },
              })
            }
            className="cursor-pointer text-red-700 underline"
          >
            Delete the campaign
          </button>
        )}
      </div>
      {confirm.dialog}
    </form>
  );
}
