import { cn } from "@/lib/utils";

/**
 * Segmented progress bar from the design: served segments in ink, the
 * current one in lime, the rest in mist.
 */
export function QueueProgress({
  position,
  total,
  segments = 5,
  tone = "light",
  className,
}: {
  /** 1 = next in line. */
  position: number;
  /** People in the queue, used to cap the rendered segments. */
  total?: number;
  segments?: number;
  /** "dark" swaps the done/remaining tones for use on ink surfaces. */
  tone?: "light" | "dark";
  className?: string;
}) {
  const count = Math.max(2, Math.min(segments, total ?? segments));
  // Ink segments are the people ahead of you, lime is your own slot, mist is
  // whoever joined behind you.
  const done = Math.max(0, Math.min(count - 1, position - 1));
  const doneTone = tone === "dark" ? "bg-white" : "bg-ink";
  const restTone = tone === "dark" ? "bg-white/25" : "bg-mist";

  return (
    <div className={cn("flex gap-1.5", className)} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className={cn(
            "h-1.5 flex-1 rounded-full",
            i < done ? doneTone : i === done ? "bg-lime" : restTone
          )}
        />
      ))}
    </div>
  );
}

/** Indigo-tinted info banner. */
export function InfoBanner({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-field bg-indigo-100 px-3 py-2.5 text-caption text-ink",
        className
      )}
    >
      <span className="mt-[2px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo text-[0.625rem] font-semibold text-white">
        i
      </span>
      <span>{children}</span>
    </div>
  );
}
