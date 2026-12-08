import { cn } from "@/lib/utils";

export type QueueStatus =
  | "waiting"
  | "almost"
  | "called"
  | "served"
  | "missed"
  | "transferred";

/** The six status pills from the design system, each a tint plus a dot. */
const STATUS: Record<
  QueueStatus,
  { label: string; pill: string; dot: string }
> = {
  waiting: { label: "Waiting", pill: "bg-indigo-100 text-ink", dot: "bg-indigo" },
  almost: { label: "Almost", pill: "bg-warning text-ink", dot: "bg-[#C98A08]" },
  called: { label: "Called", pill: "bg-lime text-ink", dot: "bg-ink" },
  served: { label: "Served", pill: "bg-success text-ink", dot: "bg-[#6E8B12]" },
  missed: { label: "Missed", pill: "bg-error text-ink", dot: "bg-[#C0453A]" },
  transferred: { label: "Transferred", pill: "bg-mist text-slate", dot: "bg-slate" },
};

export function StatusPill({
  status,
  label,
  className,
}: {
  status: QueueStatus;
  label?: string;
  className?: string;
}) {
  const tone = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-medium",
        tone.pill,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />
      {label ?? tone.label}
    </span>
  );
}
