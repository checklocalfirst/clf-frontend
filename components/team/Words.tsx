import { linkClass } from "@/components/team/social/shared";
import { inlineParts } from "@/lib/team/guide";

/** Something the team typed: line breaks kept, with **bold** and [links](https://…). */
export default function Words({ text }: { text: string }) {
  return (
    <p className="font-body text-[15px] leading-relaxed whitespace-pre-wrap break-words text-[#423926]">
      {inlineParts(text).map((part, index) =>
        part.href ? (
          <a key={index} href={part.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {part.text}
          </a>
        ) : part.bold ? (
          <strong key={index}>{part.text}</strong>
        ) : (
          part.text
        ),
      )}
    </p>
  );
}
