/**
 * "What They Offer": the names of the business's offerings, in one quiet line under About
 * like CarriedBrands. Nothing when there are none.
 */
export default function Offerings({ names }: { names: readonly string[] }) {
  if (names.length === 0) return null;
  return (
    <section aria-label="What They Offer" className="bg-[#faf6e9] px-[16px] md:page-x pb-[24px] md:pb-[40px]">
      <h2 className="font-display font-bold text-[22px] md:text-[24px] text-brown leading-[1.4] mb-[4px]">What They Offer</h2>
      {/* Inline, so the names wrap like a sentence: kept whole, they left short, ragged lines
          on phones (Tessa, Dec 2026). The no-break space keeps a dot off the start of a line. */}
      <ul className="font-body text-[19px] md:text-[20px] 2xl:text-[22px] text-brown leading-[1.6]">
        {names.map((name, i) => (
          <li key={name} className="inline">
            {name}
            {i < names.length - 1 && <span aria-hidden="true">{"\u00a0· "}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
