import { cn } from "@/lib/utils";

/** White stat card: caption label over a large value. */
export function StatCard({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("rounded-card bg-white p-5", className)}>
      <p className="text-caption text-slate">{label}</p>
      <p className="mt-1 text-h2 text-ink">{value}</p>
      {hint && <p className="mt-1 text-caption text-slate">{hint}</p>}
    </div>
  );
}
