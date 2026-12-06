import type { ReactNode } from "react";

const TONES = {
  info: "bg-[#faf6e9] border-[#b7a78c] text-[#423926]",
  success: "bg-[#f0f5ee] border-[#9ca889] text-[#2c4a34]",
  warning: "bg-amber-50 border-amber-300 text-amber-900",
  danger: "bg-red-50 border-red-200 text-red-800",
} as const;

/** A calm box for a short explanation or a status message. */
export default function Notice({
  tone = "info",
  children,
  role,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
  /** "status" or "alert" when it appears in response to something the person did. */
  role?: "status" | "alert";
}) {
  return (
    <div role={role} className={`rounded-[10px] border px-4 py-3 font-body text-[13px] leading-[1.6] ${TONES[tone]}`}>
      {children}
    </div>
  );
}
