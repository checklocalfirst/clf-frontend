"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { dashedCard, lookText, lookTitle, pillOutline, pillPrimary } from "@/components/admin/look/styles";
import { usePress, type Act } from "@/components/team/home/act";
import { TodoItem } from "@/components/team/home/TodoListsView";
import { useAuth } from "@/lib/auth";
import { campaignWeeks, cardName, getCampaignJobs, listCampaignPosts, listCampaigns, makePostFromIdea, removeIdea, type Campaign, type CampaignJobs } from "@/lib/team/campaigns";
import { addTodo } from "@/lib/team/messageBoard";
import { addDays, formatDay, todayInReno, type SocialPost } from "@/lib/team/socialPlanner";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";
import CampaignForm from "./CampaignForm";
import { CampaignBanner, campaignDays, campaignHref, campaignPhotos, IdeaForm, Loading, makersOf, PostCard, useAct, weekName } from "./campaignParts";
import { linkClass, LoadError, PLANNER_PATH, plannerHref } from "./shared";

/** One campaign: its posts week by week, the Idea Jar, and who's doing what. `id` null starts a new one. */
export default function CampaignPage({ id, editing, month }: { id: number | null; editing: boolean; month: string }) {
  const campaigns = useApiResource(async (token) => (id ? listCampaigns(token) : []), [id]);
  const campaign = campaigns.data?.find((each) => each.id === id);
  return (
    <div className="flex flex-col gap-6">
      <Link href={id && editing ? campaignHref(id, month) : plannerHref(month)} className={`${linkClass} w-fit font-body text-[15px]`}>
        ← {id && editing ? "Back to the campaign" : "All campaigns"}
      </Link>
      {id === null ? (
        <CampaignForm campaign={null} month={month} />
      ) : campaigns.error && !campaigns.data ? (
        <LoadError message={campaigns.error} retry={campaigns.refetch} />
      ) : !campaigns.data ? (
        <Loading />
      ) : !campaign ? (
        <p className={lookText}>That campaign was deleted.</p>
      ) : editing ? (
        <CampaignForm campaign={campaign} month={month} />
      ) : (
        <Storyboard campaign={campaign} month={month} reload={campaigns.refetch} />
      )}
    </div>
  );
}

function Storyboard({ campaign, month, reload }: { campaign: Campaign; month: string; reload: () => void }) {
  const posts = useApiResource((token) => listCampaignPosts(token, campaign.id), [campaign.id]);
  const jobs = useApiResource((token) => getCampaignJobs(token, campaign.id), [campaign.id]);
  const act = useAct(() => {
    reload();
    posts.refetch();
    jobs.refetch();
  });
  const all = posts.data ?? [];
  const makers = makersOf(jobs.data);
  const weeks = campaignWeeks(campaign);
  const today = todayInReno();
  const from = `&view=campaign&campaign=${campaign.id}&month=${month}`;
  const inWeek = (post: SocialPost, sunday: string) => !!post.post_date && post.post_date >= sunday && post.post_date <= addDays(sunday, 6);
  const undated = all.filter((post) => !post.post_date);
  const elsewhere = all.filter((post) => post.post_date && !weeks.some(({ sunday }) => inWeek(post, sunday)));

  const group = (key: string, title: string, note: string | null, shown: SocialPost[], newDay: string | null) => (
    <section key={key} aria-label={title} className="flex flex-col gap-4">
      <div>
        <h3 className={lookTitle}>{title}</h3>
        {note && <p className={lookText}>{note}</p>}
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
        {shown.map((post) => (
          <li key={post.id} className="flex flex-col gap-2">
            {post.post_date && <span className="text-center font-body font-bold text-[16px] text-[#253022]">{formatDay(post.post_date)}</span>}
            <PostCard post={post} makers={makers.get(post.id)} from={from} />
          </li>
        ))}
        {newDay && (
          <li className="flex">
            <Link href={`${PLANNER_PATH}?new=${newDay}&kind=other${from}`} aria-label={`Add a post: ${title}`} className={`${dashedCard} flex min-h-[150px] w-full flex-col items-center justify-center gap-1 font-body font-semibold text-[15px] text-[#596155]`}>
              <span aria-hidden="true" className="text-[24px] leading-none">
                +
              </span>
              Add a post
            </Link>
          </li>
        )}
      </ul>
    </section>
  );

  return (
    <div className="flex flex-col gap-10">
      <CampaignBanner compact campaign={campaign} eyebrow={`${campaignDays(campaign)} · ${all.length} ${all.length === 1 ? "post" : "posts"}`} photos={campaignPhotos(all)} act={act}>
        <Link href={campaignHref(campaign.id, month, true)} className={pillOutline}>
          Edit the Campaign
        </Link>
      </CampaignBanner>
      <div className="grid grid-cols-1 items-start gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(300px,26%)]">
        <div className="flex flex-col gap-10">
          {posts.error && !posts.data && <LoadError message={posts.error} retry={posts.refetch} />}
          {!posts.data && !posts.error && <Loading />}
          {posts.data && (
            <>
              {weeks.map(({ sunday, theme }, i) => {
                const saturday = addDays(sunday, 6);
                const first = [sunday, campaign.starts_on!, today].sort()[2];
                return group(sunday, theme ? `Week ${i + 1}: ${theme}` : `Week ${i + 1}`, weekName(sunday, saturday), all.filter((post) => inWeek(post, sunday)), first <= saturday ? first : null);
              })}
              {elsewhere.length > 0 && group("elsewhere", "Before or After", "These posts fall outside the campaign's dates.", elsewhere, null)}
              {group("undated", "No Day Yet", weeks.length > 0 ? "Open one to choose its day." : "Add dates to the campaign when you know them, and its weeks show up here.", undated, "idea")}
            </>
          )}
        </div>
        <aside className="flex flex-col gap-10">
          <IdeaJar campaign={campaign} month={month} act={act} />
          {jobs.error && !jobs.data && <LoadError message={jobs.error} retry={jobs.refetch} />}
          {jobs.data && <Jobs campaign={campaign} jobs={jobs.data} posts={all} act={act} />}
        </aside>
      </div>
    </div>
  );
}

const NOTES = ["bg-[#fdf3da]", "bg-[#e3ecdc]", "bg-[#f6e3d8]"];

function IdeaJar({ campaign, month, act }: { campaign: Campaign; month: string; act: Act }) {
  const { busy, press } = usePress(act);
  const router = useRouter();
  return (
    <section aria-labelledby="jar-title" className="flex flex-col gap-4">
      <div>
        <h3 id="jar-title" className={lookTitle}>
          The Idea Jar
        </h3>
        <p className={lookText}>Anyone on the team can toss one in.</p>
      </div>
      <IdeaForm campaignId={campaign.id} act={act} />
      <ul className="flex flex-col gap-3">
        {campaign.ideas.map(({ id, idea, created_by }) => (
          <li key={id} className={`flex flex-col gap-2 rounded-[6px] px-5 py-4 font-body shadow-[0_3px_8px_rgba(66,57,38,0.12)] ${NOTES[id % NOTES.length]}`}>
            <p className="text-[16px] leading-snug text-[#423926] whitespace-pre-wrap break-words">{idea}</p>
            <p className="flex flex-wrap items-center gap-x-4 text-[13px] text-[#596155]">
              {created_by && <span>{created_by}</span>}
              <button
                type="button"
                disabled={busy}
                aria-label={`Make it a post: ${idea}`}
                onClick={() =>
                  press(async (token) => {
                    const post = await makePostFromIdea(token, campaign.id, id);
                    router.push(`${PLANNER_PATH}?post=${post.id}&view=campaign&campaign=${campaign.id}&month=${month}`);
                  }, "It's a post now.")
                }
                className={`${linkClass} cursor-pointer font-semibold`}
              >
                Make it a post
              </button>
              <button type="button" disabled={busy} aria-label={`Remove: ${idea}`} onClick={() => press((token) => removeIdea(token, campaign.id, id))} className={`${linkClass} cursor-pointer`}>
                Remove
              </button>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Jobs({ campaign, jobs, posts, act }: { campaign: Campaign; jobs: CampaignJobs; posts: SocialPost[]; act: Act }) {
  const { user } = useAuth();
  const isAdmin = user?.accountType === "admin";
  const [adding, setAdding] = useState(false);
  const busyPeople = jobs.people.filter(({ todos }) => todos.length > 0);
  return (
    <section aria-labelledby="jobs-title" className="flex flex-col gap-4">
      <div>
        <h3 id="jobs-title" className={lookTitle}>
          Who&apos;s Doing What
        </h3>
        <p className={lookText}>These are on each person&apos;s own to-do list on Home too.</p>
      </div>
      {jobs.locked ? (
        <p className="rounded-[18px] bg-[#f1ede4] px-5 py-4 font-body text-[15px] text-[#423926]">
          <Link href="/admin/team" className={linkClass}>
            Read and tick your messages on Home
          </Link>{" "}
          and the jobs show up here.
        </p>
      ) : (
        <>
          {busyPeople.map(({ user_id, name, todos }) => {
            const left = todos.filter(({ done_at }) => !done_at).length;
            return (
              <div key={user_id} className="flex flex-col gap-4 rounded-[18px] border border-[#ebe4d0] bg-white p-5">
                <div className="flex items-baseline justify-between gap-3 font-body">
                  <h4 className="font-bold text-[18px] text-[#253022]">{name}</h4>
                  <span className="text-[14px] text-[#596155]">{left ? `${left} to do` : "All done!"}</span>
                </div>
                <ul className="flex flex-col gap-4">
                  {todos.map((todo) => (
                    <TodoItem key={todo.id} todo={todo} act={act} canTick={isAdmin || user_id === user?.user_id} />
                  ))}
                </ul>
              </div>
            );
          })}
          {adding ? (
            <JobForm campaignId={campaign.id} people={isAdmin ? jobs.people : []} posts={posts} act={act} onDone={() => setAdding(false)} />
          ) : (
            <button type="button" onClick={() => setAdding(true)} className={`${dashedCard} cursor-pointer px-5 py-4 text-left font-body font-semibold text-[16px] text-[#2c4a34]`}>
              + {isAdmin ? "Give someone a job" : "Add a job for yourself"}
            </button>
          )}
        </>
      )}
    </section>
  );
}

const JOB_FIELDS = { assigned_to: "Who", title: "What needs doing", due_date: "Due (optional)" };

/** `people` is empty for a team account, which can only add to its own list. */
function JobForm({ campaignId, people, posts, act, onDone }: { campaignId: number; people: CampaignJobs["people"]; posts: SocialPost[]; act: Act; onDone: () => void }) {
  const form = useFormSubmit({ idPrefix: "job-", fields: JOB_FIELDS });
  const [who, setWho] = useState(people[0]?.user_id ?? "");
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [chosen, setChosen] = useState<number[]>([]);
  return (
    <form
      onSubmit={form.handleSubmit(async () => {
        await act((token) => addTodo(token, { title, due_date: due || undefined, assigned_to: who || undefined, campaign_id: campaignId, post_ids: chosen }), "Job added.");
        onDone();
      })}
      className="flex flex-col gap-4 rounded-[18px] border border-[#ebe4d0] bg-white p-5"
    >
      <ErrorSummary {...form.summary} />
      {people.length > 0 && (
        <FormField as="select" label={JOB_FIELDS.assigned_to} {...form.field("assigned_to")} value={who} onChange={(e) => setWho(e.target.value)}>
          {people.map(({ user_id, name }) => (
            <option key={user_id} value={user_id}>
              {name}
            </option>
          ))}
        </FormField>
      )}
      <FormField label={JOB_FIELDS.title} {...form.field("title")} value={title} maxLength={300} placeholder="Take pictures for these posts" onChange={(e) => setTitle(e.target.value)} />
      <FormField label={JOB_FIELDS.due_date} type="date" {...form.field("due_date")} value={due} onChange={(e) => setDue(e.target.value)} />
      {posts.length > 0 && (
        <fieldset className="flex flex-col gap-2 font-body text-[14px] text-[#423926]">
          <legend className="mb-2 font-semibold text-[13px]">Which posts? (optional)</legend>
          <div className="flex max-h-[280px] flex-col gap-2 overflow-y-auto">
            {posts.map((post) => (
              <label key={post.id} className="flex cursor-pointer items-start gap-2">
                <input type="checkbox" checked={chosen.includes(post.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, post.id] : chosen.filter((id) => id !== post.id))} className="mt-[3px] size-4 flex-shrink-0 accent-[#2c4a34]" />
                <span>
                  {cardName(post)}
                  {post.post_date && <span className="text-[#596155]">, {formatDay(post.post_date)}</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={form.submitting} className={pillPrimary}>
          Add the Job
        </button>
        <button type="button" onClick={onDone} className={`${linkClass} cursor-pointer font-body text-[15px]`}>
          Cancel
        </button>
      </div>
    </form>
  );
}
