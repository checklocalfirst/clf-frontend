/**
 * "What they offer": the names of the business's offerings, in one quiet line under About
 * like CarriedBrands. Nothing when there are none.
 */
export default function Offerings({ names }: { names: readonly string[] }) {
  if (names.length === 0) return null;
  return (
    <section aria-label="What they offer" className="bg-[#faf6e9] px-[16px] md:px-[64px] pb-[24px] md:pb-[40px]">
      <h2 className="font-display font-bold text-[14px] md:text-[24px] text-[#423926] leading-[1.6]">What they offer</h2>
      <ul className="font-body text-[14px] md:text-[20px] text-[rgba(66,57,38,0.8)] leading-[1.6] flex flex-wrap">
        {names.map((name, i) => (
          <li key={name}>
            {name}
            {i < names.length - 1 && <span aria-hidden="true" className="mx-[8px] md:mx-[12px]">·</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
