"use client";

import Banner from "@/components/admin/look/Banner";
import { useState } from "react";
import OutreachPanel from "@/components/admin/OutreachPanel";
import PremiumMark from "@/components/admin/PremiumMark";
import { RowCheckbox, SelectAllCheckbox, useSelection } from "@/components/admin/useSelection";
import EmptyState from "@/components/dashboard/EmptyState";
import { useToast } from "@/components/dashboard/ToastProvider";
import { getSurveyResults, surveyLink, type SurveyResponse, type SurveyResults } from "@/lib/pilotSurvey/api";
import { answerLines, PARTS, type Question } from "@/lib/pilotSurvey/questions";
import { useApiResource } from "@/lib/useApiResource";

const QUESTIONS = PARTS.flatMap(({ questions }) => questions);
const VIEWS = ["By business", "By question"] as const;
const CARD = "bg-white border border-[#dbe0d9] rounded-[16px] p-6";

/** The Nest and Photography By Izabella are our own, so "Select all" leaves them out. */
const OUR_OWN = [7, 30];

const sentOn = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric" });

/** What the pilot businesses answered, and a link to send to the ones who haven't yet. */
export default function SurveyResultsView() {
  const { data, error, refetch } = useApiResource(getSurveyResults);
  const [view, setView] = useState<(typeof VIEWS)[number]>("By business");

  return (
    <div className="flex flex-col gap-6">
      <Banner compact title="Pilot Survey" script="They took a chance on us first." photos={["/membership/honed-by-jones-market.jpg"]} photoPosition="50% 22%" />
      {error && !data && (
        <p role="alert" className="font-body text-[14px] text-[#9b2c2c]">
          {error}
        </p>
      )}
      {!data && !error && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
      {data && (
        <>
          <Totals results={data} />
          {data.responses.length === 0 ? (
            <EmptyState title="No answers yet" message="Each one shows up here as soon as a business sends it." />
          ) : (
            <>
              <div className="flex gap-2" role="group" aria-label="How to read the answers">
                {VIEWS.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setView(name)}
                    aria-pressed={view === name}
                    className={`px-4 py-2 rounded-full border font-display font-bold text-[12px] transition-colors cursor-pointer ${
                      view === name
                        ? "bg-[#2c4a34] border-[#2c4a34] text-white"
                        : "bg-white border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {view === "By business" ? <ByBusiness responses={data.responses} /> : <ByQuestion responses={data.responses} />}
            </>
          )}
          <Waiting businesses={data.waiting} onSent={refetch} />
        </>
      )}
    </div>
  );
}

function Totals({ results: { responses, waiting } }: { results: SurveyResults }) {
  const answered = new Set(responses.map(({ business }) => business.id)).size;
  const ratings = responses.flatMap(({ answers }) => (typeof answers.ease === "number" ? [answers.ease] : []));
  const average = ratings.length > 0 && ratings.reduce((sum, n) => sum + n, 0) / ratings.length;
  return (
    <p className="font-body text-[15px] text-[#423926]">
      {answered} of {answered + waiting.length} live businesses have answered.
      {average !== false && ` They rate the website ${average.toFixed(1)} out of 10 for being easy to use.`}
    </p>
  );
}

function AnswerText({ question, response }: { question: Question; response: SurveyResponse }) {
  const lines = answerLines(question, response.answers);
  return (
    <>
      {lines.map((line) => (
        <p key={line} className="font-body text-[15px] text-[#253022] whitespace-pre-wrap break-words">
          {line}
        </p>
      ))}
      {question.id === "testi" && (
        <p className="font-body text-[13px] text-[#596155]">
          {response.answers.testi_ok ? "OK to share with their name and business name." : "They didn't tick the box to share it, so ask first."}
        </p>
      )}
    </>
  );
}

function ByBusiness({ responses }: { responses: SurveyResponse[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {responses.map((response) => (
        <li key={response.id} className={CARD}>
          <details>
            <summary className="cursor-pointer font-display font-bold text-[16px] text-[#423926]">
              {response.business.name}
              <PremiumMark id={response.business.id} />
              <span className="ml-2 font-body font-normal text-[13px] text-[#596155]">{sentOn(response.created_at)}</span>
            </summary>
            <dl className="mt-5 flex flex-col gap-5 max-w-[760px]">
              {QUESTIONS.filter((question) => answerLines(question, response.answers).length > 0).map((question) => (
                <div key={question.id} className="flex flex-col gap-1">
                  <dt className="font-body text-[14px] text-[#596155]">{question.label}</dt>
                  <dd className="flex flex-col gap-1">
                    <AnswerText question={question} response={response} />
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </li>
      ))}
    </ul>
  );
}

function ByQuestion({ responses }: { responses: SurveyResponse[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {QUESTIONS.map((question) => {
        const answered = responses.filter(({ answers }) => answerLines(question, answers).length > 0);
        if (answered.length === 0) return null;
        return (
          <li key={question.id} className={CARD}>
            <h3 className="font-display font-bold text-[16px] text-[#423926] max-w-[760px]">{question.label}</h3>
            <dl className="mt-4 flex flex-col gap-4 max-w-[760px]">
              {answered.map((response) => (
                <div key={response.id} className="flex flex-col gap-1">
                  <dt className="font-body text-[13px] text-[#596155]">{response.business.name}</dt>
                  <dd className="flex flex-col gap-1">
                    <AnswerText question={question} response={response} />
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

function Waiting({ businesses, onSent }: { businesses: SurveyResults["waiting"]; onSent: () => void }) {
  const toast = useToast();
  const selection = useSelection(businesses.map(({ id }) => id));
  const pilots = businesses.filter(({ id }) => !OUR_OWN.includes(id));
  const allPilots = pilots.length > 0 && pilots.every(({ id }) => selection.isSelected(id));
  if (businesses.length === 0) return null;

  async function copy(name: string, token: string) {
    try {
      await navigator.clipboard.writeText(surveyLink(token));
      toast.success(`Copied the link for ${name}.`);
    } catch {
      toast.error("The link couldn't be copied. Please try again.");
    }
  }

  return (
    <details className={CARD}>
      <summary className="cursor-pointer font-display font-bold text-[16px] text-[#423926]">
        Haven&apos;t answered yet ({businesses.length})
      </summary>
      <p className="mt-4 font-body text-[14px] text-[#596155] max-w-[640px]">
        Tick who to email, then preview it below. Nothing sends until you say so. Each business has its own link, so only
        send a copied link to the business it belongs to.
      </p>
      <p className="mt-2 mb-4 font-body text-[14px] text-[#596155] max-w-[640px]">
        &ldquo;Select all&rdquo; leaves out The Nest and Photography By Izabella. To send yourself a test, tick only The Nest.
      </p>
      <SelectAllCheckbox
        total={pilots.length}
        allSelected={allPilots}
        someSelected={selection.selected.length > 0 && !allPilots}
        onChange={(on) => {
          selection.clear();
          pilots.forEach(({ id }) => selection.toggle(id, on));
        }}
      />
      <ul className="mt-3 flex flex-col max-w-[760px]">
        {businesses.map(({ id, name, token }) => (
          <li key={id} className="flex items-center justify-between gap-4 border-t border-[#dbe0d9] py-3">
            <span className="flex items-center gap-3 font-body text-[15px] text-[#253022]">
              <RowCheckbox label={`Email ${name}`} checked={selection.isSelected(id)} onChange={(on) => selection.toggle(id, on)} />
              <span>
                {name}
                <PremiumMark id={id} />
              </span>
            </span>
            {token && (
              <button
                type="button"
                onClick={() => copy(name, token)}
                className="flex-shrink-0 cursor-pointer font-body text-[14px] text-[#2c4a34] underline underline-offset-4"
              >
                Copy link<span className="sr-only"> for {name}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-6">
        <OutreachPanel
          audience={{ kind: "pilot_survey", business_ids: selection.selected }}
          title="Send the feedback email"
          recipient={{ one: "business", many: "businesses" }}
          nameFor={(id) => businesses.find((business) => business.id === id)?.name ?? `Business #${id}`}
          onSent={() => {
            selection.clear();
            onSent();
          }}
        />
      </div>
    </details>
  );
}
