import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/**
 * tailwind-merge only knows Tailwind's stock scales. The easyQ theme adds its
 * own font sizes (text-h2, text-label, …) and radii (rounded-card, …), and
 * without registering them here twMerge mistakes e.g. `text-label` for a text
 * *colour* and silently drops the real colour class next to it.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display",
            "h1",
            "h2",
            "h3",
            "body-lg",
            "body",
            "label",
            "caption",
          ],
        },
      ],
      rounded: [{ rounded: ["chip", "field", "card", "panel", "bento", "hero"] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
