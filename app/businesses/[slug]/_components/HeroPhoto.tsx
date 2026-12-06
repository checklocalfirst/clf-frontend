import Image from "next/image";

// The hero is switched off for now (it was hidden with a TEMP class in both layouts).
// Set to true to bring it back, with the pilot badge on top.
const SHOW_HERO = false;

const FALLBACK = "/mainpage3.JPG";
const PILOT_BADGE = "/newpilotlogo.png";

/** The big listing photo, with the pilot badge for pilot businesses. Currently hidden. */
export default function HeroPhoto({ name, photoUrl, pilot }: { name: string; photoUrl?: string; pilot: boolean }) {
  if (!SHOW_HERO) return null;
  const src = photoUrl ?? FALLBACK;
  const badge = (size: string, sizes: string) =>
    pilot && (
      <div className={`absolute z-10 ${size}`}>
        <Image src={PILOT_BADGE} alt="Pilot Business" fill sizes={sizes} className="object-contain" style={{ transform: "rotate(2.97deg)" }} />
      </div>
    );
  return (
    <>
      <div className="md:hidden relative mx-[16px] mt-[24px] h-[240px] bg-[#c96f47] rounded-[12px] overflow-hidden">
        <Image src={src} alt={`${name} storefront`} fill priority sizes="100vw" className="object-cover" />
        {badge("bottom-[8px] right-[8px] w-[96px] h-[82px]", "96px")}
      </div>
      <div className="hidden md:block relative h-[700px] bg-[#b7a78c] overflow-hidden">
        <Image src={src} alt={`${name} storefront`} fill priority sizes="100vw" className="object-cover" />
        {badge("bottom-[24px] right-[40px] w-[292px] h-[248px]", "292px")}
      </div>
    </>
  );
}
