"use client";

import { useEffect } from "react";
import Banner from "@/components/admin/look/Banner";
import { bannerText, lookTitle, whiteCard } from "@/components/admin/look/styles";
import { getGuide, inlineParts, type GuideBlock, type GuideSection } from "@/lib/team/guide";
import { todayInReno } from "@/lib/team/socialPlanner";
import { useApiResource } from "@/lib/useApiResource";
import { linkClass, LoadError, PLANNER_PATH, PlannerHeader } from "./shared";

/** How we do social media, one tab away from where the posts are made. */
export default function PlannerGuide({ month }: { month: string }) {
  const { data: sections, loading, error, refetch } = useApiResource(getGuide, []);

  // The guide arrives after the page does, so a link to a section has to be followed here.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (sections && id) document.getElementById(id)?.scrollIntoView();
  }, [sections]);

  return (
    <div className="flex flex-col gap-8">
      <PlannerHeader month={month} view="guide" newPostHref={`${PLANNER_PATH}?new=${todayInReno()}&month=${month}`} />
      <Banner title="How We Do Social Media" script="You've got this." photos={["/home/neighbors.jpg"]} compact>
        <p className={bannerText}>
          From choosing who to feature to answering comments. Tap a topic to jump to it. You can tick the checklists as you go,
          and they start fresh each time you open this page.
        </p>
      </Banner>
      {error && <LoadError message={error} retry={refetch} />}
      {!sections && loading && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
      {sections && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[calc(290px*var(--bigger))_minmax(0,1fr)]">
          <nav aria-label="Guide topics" id="guide-topics" className="scroll-mt-20 lg:scroll-mt-4 rounded-[18px] bg-[#e3ecdc] p-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
            <ul className="flex flex-col gap-1">
              {sections.map(({ id, title }) => (
                <li key={id}>
                  <a href={`#${id}`} className="flex items-start gap-[10px] rounded-[10px] px-3 py-2 font-body font-semibold text-[14px] leading-snug text-[#2c4a34] hover:bg-white">
                    {/* Sits on the first line of the topic, so longer ones wrap beside it. */}
                    <span aria-hidden="true" className="mt-[6px] size-[7px] flex-shrink-0 rounded-full bg-[#e0a63a]" />
                    <span>{title}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex flex-col gap-6">
            {sections.map((section) => (
              <Section key={section.id} section={section} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ section: { id, title, blocks } }: { section: GuideSection }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`${whiteCard} flex scroll-mt-20 flex-col gap-4 p-5 sm:p-8 lg:scroll-mt-4 [&>*]:max-w-[880px] font-body text-[15px] leading-relaxed text-[#423926]`}>
      <h3 id={`${id}-title`} className={lookTitle}>
        {title}
      </h3>
      {blocks.map((block, index) => (
        <Block key={index} block={block} />
      ))}
      <a href="#guide-topics" className={`${linkClass} w-fit text-[13px] lg:hidden`}>
        Back to the topics
      </a>
    </section>
  );
}

function Block({ block }: { block: GuideBlock }) {
  switch (block.type) {
    case "heading":
      return <h4 className="pt-2 font-display font-bold text-[16px]">{block.text}</h4>;
    case "text":
      return (
        <p>
          <Inline text={block.text} />
        </p>
      );
    case "example":
      return <pre className="rounded-[10px] bg-[#faf6e9] p-4 font-body text-[14px] whitespace-pre-wrap">{block.text}</pre>;
    case "table":
      return (
        // Focusable so it can be scrolled sideways with the keyboard on a small screen.
        <div className="overflow-x-auto rounded-[10px] border border-[#dbe0d9] bg-white" tabIndex={0} role="group" aria-label={`Table: ${block.head.join(", ")}`}>
          <table className="w-full min-w-[520px] border-collapse text-left text-[14px]">
            <thead className="bg-[#f1ede4]">
              <tr>
                {block.head.map((cell, index) => (
                  <th key={index} scope="col" className="px-3 py-2 font-semibold">
                    <Inline text={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, index) => (
                <tr key={index} className="border-t border-[#dbe0d9] align-top">
                  {row.map((cell, column) => (
                    <td key={column} className="px-3 py-2">
                      <Inline text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "list": {
      if (block.kind === "checks") {
        return (
          <ul className="flex flex-col gap-2">
            {block.items.map((item) => (
              <li key={item}>
                <label className="flex cursor-pointer items-start gap-3 has-checked:text-[#7a6a4d] has-checked:line-through">
                  <input type="checkbox" className="mt-[5px] size-4 flex-shrink-0 accent-[#2c4a34]" />
                  <span>
                    <Inline text={item} />
                  </span>
                </label>
              </li>
            ))}
          </ul>
        );
      }
      const List = block.kind === "steps" ? "ol" : "ul";
      return (
        <List className={`flex flex-col gap-2 pl-6 ${block.kind === "steps" ? "list-decimal" : "list-disc"}`}>
          {block.items.map((item) => (
            <li key={item}>
              <Inline text={item} />
            </li>
          ))}
        </List>
      );
    }
  }
}

function Inline({ text }: { text: string }) {
  return inlineParts(text).map((part, index) =>
    part.href ? (
      <a key={index} href={part.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
        {part.text}
      </a>
    ) : part.bold ? (
      <strong key={index}>{part.text}</strong>
    ) : (
      part.text
    ),
  );
}
