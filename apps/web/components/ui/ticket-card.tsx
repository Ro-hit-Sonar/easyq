import { cn } from "@/lib/utils";

/**
 * Graphite ticket card: "Your ticket" caption over the oversized code.
 * `tone="lime"` is the it's-your-turn variant.
 */
export function TicketCard({
  code,
  label = "Your ticket",
  meta,
  tone = "dark",
  className,
}: {
  code: string;
  label?: string;
  meta?: React.ReactNode;
  tone?: "dark" | "lime";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-card p-5",
        tone === "lime" ? "bg-lime text-ink" : "bg-graphite text-white",
        className
      )}
    >
      <p
        className={cn(
          "text-caption",
          tone === "lime" ? "text-ink/70" : "text-white/60"
        )}
      >
        {label}
      </p>
      <p className="mt-1 text-[2.75rem] font-medium leading-none tracking-tight">
        {code}
      </p>
      {meta && (
        <div
          className={cn(
            "mt-2 text-caption",
            tone === "lime" ? "text-ink/70" : "text-white/60"
          )}
        >
          {meta}
        </div>
      )}
    </div>
  );
}
