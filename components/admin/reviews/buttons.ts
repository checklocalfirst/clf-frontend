/** Button styles shared by the Reviews page's decision controls. */
const choiceBase =
  "flex-1 rounded-[8px] border px-3 py-2 text-center font-display text-[12px] font-bold uppercase transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2c4a34] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60";

const choiceOn = {
  approve: "border-[#2c4a34] bg-[#2c4a34] text-white",
  changes: "border-amber-700 bg-amber-700 text-white",
  reject: "border-red-700 bg-red-700 text-white",
} as const;

/** Approve / Needs changes / Publish / Dismiss. */
export function choiceButton(on: boolean, tone: keyof typeof choiceOn): string {
  return `${choiceBase} ${on ? choiceOn[tone] : "border-[#dbe0d9] bg-white text-[#423926] hover:border-[#b7a78c]"}`;
}

/** "Send back with this note", "Decline with this note"…: moves the item to Ready. */
export const confirmButton =
  "rounded-[8px] bg-[#2c4a34] px-4 py-2 font-display text-[12px] font-bold uppercase text-white transition-colors hover:bg-[#253022] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60";

export const linkButton =
  "font-display text-[11px] font-bold uppercase text-[#596155] transition-colors hover:text-[#253022] cursor-pointer disabled:opacity-60";

/** The page's main action: save every Ready decision and email the owners. */
export const saveButton =
  "rounded-[8px] bg-[#2c4a34] px-6 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60";
