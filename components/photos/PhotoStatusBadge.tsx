import { photoStatusLabel, type PhotoStatus } from "@/lib/photos/model";

const STYLES: Record<PhotoStatus, string> = {
  pending: "bg-amber-50 border-amber-200 text-amber-800",
  approved: "bg-[#f0f5ee] border-[#9ca889] text-[#2c4a34]",
  rejected: "bg-red-50 border-red-200 text-red-700",
};

/** "In review" / "Approved" / "Not approved". Always text, never colour alone. */
export default function PhotoStatusBadge({ status }: { status: PhotoStatus }) {
  return (
    <span
      className={`inline-flex w-fit items-center rounded-full border px-2 py-[2px] font-display text-[11px] font-bold uppercase tracking-wide ${STYLES[status]}`}
    >
      {photoStatusLabel(status)}
    </span>
  );
}
