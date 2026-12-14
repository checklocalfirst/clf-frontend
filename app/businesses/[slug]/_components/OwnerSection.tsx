import Image from "next/image";
import TextWithBreaks from "@/components/TextWithBreaks";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";

const HEADING = "MEET THE OWNER";

// Past this length the side-by-side layout leaves the polaroid stranded above a lot of
// empty space, so long bios stack the photo above the text instead.
const LONG_BIO = 500;

/** The owner's photo as a taped-on polaroid, captioned "MEET <FIRST NAME>". */
function OwnerPolaroid({ photoUrl, photoPosition, caption, alt }: { photoUrl: string; photoPosition?: string; caption: string; alt: string }) {
  return (
    <div className="relative flex-shrink-0">
      <div
        className="absolute flex items-center justify-center"
        style={{ left: "-95px", top: "-50px", width: "95px", height: "62px" }}
        aria-hidden="true"
      >
        <div className="bg-[rgba(156,168,137,0.88)] h-[30px] w-[90px]" style={{ transform: "rotate(-22deg)" }} />
      </div>
      <div className="relative bg-[#faf6e9] rounded-[4px] shadow-[0px_8px_16px_0px_rgba(0,0,0,0.25)] w-[380px] h-[453px]">
        <div className="absolute rounded-[2px] overflow-hidden" style={{ top: "33px", left: "24px", right: "26px", height: "330px" }}>
          <Image src={photoUrl} unoptimized={skipsImageOptimiser(photoUrl)} alt={alt} fill sizes="330px" className="object-cover" style={photoPosition ? { objectPosition: photoPosition } : undefined} />
        </div>
        <p
          className="absolute font-display text-[14px] text-[#423926] tracking-[0.56px] whitespace-nowrap overflow-hidden text-ellipsis"
          style={{ left: "24px", right: "26px", top: "403px", textAlign: "center" }}
        >
          {caption}
        </p>
      </div>
    </div>
  );
}

/**
 * "Meet the owner": the owner's bio, with their approved portrait as a polaroid. Without a
 * portrait (none yet, or still in review) the bio stands on its own.
 */
export default function OwnerSection({
  bio,
  photoUrl,
  photoPosition,
  firstName,
  businessName,
}: {
  bio: string;
  photoUrl: string | null;
  /** Where the square frame centers the portrait (CSS object-position; API 056). */
  photoPosition?: string;
  /** The polaroid's caption; the business name when the owner's name isn't public. */
  firstName: string;
  /** For the portrait's alt text: "<business> owner". */
  businessName: string;
}) {
  const caption = `MEET ${firstName.toUpperCase()}`;
  const photoAlt = `${businessName} owner`;
  const long = bio.length > LONG_BIO;
  const bioText = <TextWithBreaks text={bio} />;

  // On the sage (#9ca889) panels the text is dark green: the old cream was 2.3:1.
  if (!photoUrl) {
    return (
      <>
        <div className="hidden md:block bg-[#9ca889] py-[67px] pl-[139px] pr-[105px]">
          <h2 className="font-display font-bold text-[64px] text-[#253022] tracking-[0.64px] leading-none">{HEADING}</h2>
          <p className="font-body text-[20px] text-[#253022] leading-[1.6] mt-[40px] max-w-[880px]">{bioText}</p>
        </div>
        <div className="md:hidden px-[16px] pb-[32px]">
          <h2 className="font-display font-bold text-[26px] text-[#253022] tracking-[0.26px] leading-none">{HEADING}</h2>
          <p className="font-body text-[12px] text-[#666b61] leading-[22px] mt-[16px]">{bioText}</p>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="hidden md:block bg-[#9ca889] py-[67px]">
        {long ? (
          <div className="flex flex-col items-center text-center pl-[139px] pr-[105px] gap-[48px]">
            <h2 className="font-display font-bold text-[64px] text-[#253022] tracking-[0.64px] leading-none">{HEADING}</h2>
            <OwnerPolaroid photoUrl={photoUrl} photoPosition={photoPosition} caption={caption} alt={photoAlt} />
            <p className="w-full text-left font-body text-[20px] text-[#253022] leading-[1.6]">{bioText}</p>
          </div>
        ) : (
          <div className="flex items-start pl-[139px] pr-[105px] gap-[253px]">
            {/* Sits 31px lower than the text, to match the design. */}
            <div className="mt-[31px]">
              <OwnerPolaroid photoUrl={photoUrl} photoPosition={photoPosition} caption={caption} alt={photoAlt} />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-display font-bold text-[64px] text-[#253022] tracking-[0.64px] leading-none">{HEADING}</h2>
              <p className="font-body text-[20px] text-[#253022] leading-[1.6] mt-[56px]">{bioText}</p>
            </div>
          </div>
        )}
      </div>

      <div className="md:hidden px-[16px] pb-[32px]">
        <h2 className="font-display font-bold text-[26px] text-[#253022] tracking-[0.26px] leading-none">{HEADING}</h2>
        <div className="relative mt-[16px] aspect-square bg-[#c9d2cf] rounded-[12px] overflow-hidden">
          <Image src={photoUrl} unoptimized={skipsImageOptimiser(photoUrl)} alt={photoAlt} fill sizes="calc(100vw - 32px)" className="object-cover" style={photoPosition ? { objectPosition: photoPosition } : undefined} />
        </div>
        <p className="font-body text-[12px] text-[#666b61] leading-[22px] mt-[16px]">{bioText}</p>
      </div>
    </>
  );
}
