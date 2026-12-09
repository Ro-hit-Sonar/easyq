import { ImageResponse } from "next/og"

/**
 * The easyQ mark on ink with the lime dot, the same drawing as app/apple-icon.tsx (claude-design Logo):
 * the manifest's home-screen icons and the notification icon.
 */
export function appIcon(size: number, padding = 0.2): ImageResponse {
  const inner = Math.round(size * (1 - padding * 2))
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0B0D12" }}>
        <svg width={inner} height={inner} viewBox="0 0 40 40" fill="none">
          <circle cx="18" cy="18" r="12.5" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M26.5 26.5L34 34" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <circle cx="18" cy="18" r="4" fill="#CDF83C" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  )
}
