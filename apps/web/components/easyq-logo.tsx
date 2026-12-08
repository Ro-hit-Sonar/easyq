import { cn } from "@/lib/utils";

/**
 * The easyQ mark — a magnifier, optionally with the lime "now serving" dot
 * in the lens. Geometry is taken from the design export (40×40 viewBox:
 * lens r=12.5 at 18,18; handle 26.5→34).
 */
export function EasyQMark({
  className,
  strokeWidth = 2.4,
  dot = "none",
  dotClassName,
}: {
  className?: string;
  strokeWidth?: number;
  /** "lime" and "ink" fill the lens; "none" leaves it empty, as the nav tile does. */
  dot?: "none" | "lime" | "ink";
  dotClassName?: string;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={cn("h-7 w-7", className)}
    >
      <circle
        cx="18"
        cy="18"
        r="12.5"
        stroke="currentColor"
        strokeWidth={strokeWidth}
      />
      <path
        d="M26.5 26.5L34 34"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {dot !== "none" && (
        <circle
          cx="18"
          cy="18"
          r="4"
          className={cn(dot === "lime" ? "fill-lime" : "fill-ink", dotClassName)}
        />
      )}
    </svg>
  );
}

export function EasyQLogo({
  variant = "dark",
  className,
  markClassName,
  dot = "lime",
  showWordmark = true,
}: {
  /** "dark" = ink mark/wordmark for light surfaces, "light" = white on dark. */
  variant?: "dark" | "light";
  className?: string;
  markClassName?: string;
  dot?: "none" | "lime" | "ink";
  showWordmark?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2",
        variant === "light" ? "text-white" : "text-ink",
        className
      )}
    >
      <EasyQMark className={markClassName} strokeWidth={3} dot={dot} />
      {showWordmark && (
        <span className="text-[1.0625rem] font-semibold tracking-tight">
          easyQ
        </span>
      )}
    </span>
  );
}
