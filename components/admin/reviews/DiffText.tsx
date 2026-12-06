import { wordDiff } from "@/lib/text/wordDiff";

/**
 * Text with removed words struck through in red and added words underlined in green.
 * Screen readers hear "removed" and "added" around each change.
 */
export default function DiffText({ before, after, empty = "Empty" }: { before: string; after: string; empty?: string }) {
  const parts = wordDiff(before, after);
  if (parts.length === 0) return <p className="font-body text-[14px] italic text-[#596155]">{empty}</p>;
  return (
    <p className="whitespace-pre-wrap break-words font-body text-[14px] leading-[1.7] text-[#423926]">
      {parts.map((part, i) =>
        part.type === "same" ? (
          <span key={i}>{part.text}</span>
        ) : part.type === "removed" ? (
          <del key={i} className="rounded-[3px] bg-red-50 text-red-800 decoration-red-700">
            <span className="sr-only">[removed: </span>
            {part.text}
            <span className="sr-only">]</span>
          </del>
        ) : (
          <ins key={i} className="rounded-[3px] bg-[#e5efe1] text-[#253022] no-underline">
            <span className="sr-only">[added: </span>
            {part.text}
            <span className="sr-only">]</span>
          </ins>
        )
      )}
    </p>
  );
}
