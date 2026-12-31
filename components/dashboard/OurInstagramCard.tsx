import type { AnalyticsSeries } from "@/lib/business-dashboard";

const total = (days: Record<string, number> | undefined) => Object.values(days ?? {}).reduce((sum, count) => sum + count, 0);

/** How often we shared a business on our own Instagram. Hidden for a stretch with none. */
export default function OurInstagramCard({ series }: { series: AnalyticsSeries }) {
  const counts = [
    { count: total(series.our_story), one: "time on our stories", many: "times on our stories" },
    { count: total(series.our_post), one: "post on our feed", many: "posts on our feed" },
  ].filter(({ count }) => count > 0);
  if (counts.length === 0) return null;

  return (
    <section aria-labelledby="our-instagram" className="flex flex-col gap-3 rounded-[16px] border border-[#dbe0d9] bg-white p-6">
      <h3 id="our-instagram" className="font-display font-bold text-[18px] text-[#423926]">
        Shared by Check Local First
      </h3>
      <ul className="flex flex-wrap gap-x-10 gap-y-3">
        {counts.map(({ count, one, many }) => (
          <li key={many} className="flex items-baseline gap-2 font-body text-[14px] text-[#596155]">
            <span className="font-display font-bold text-[32px] leading-none text-[#2c4a34]">{count}</span> {count === 1 ? one : many}
          </li>
        ))}
      </ul>
      <p className="font-body text-[14px] text-[#596155]">
        How often we put your business in front of our followers on{" "}
        <a href="https://www.instagram.com/checklocalfirstreno/" target="_blank" rel="noopener noreferrer" className="text-[#2c4a34] underline">
          Instagram
        </a>
        .
      </p>
    </section>
  );
}
