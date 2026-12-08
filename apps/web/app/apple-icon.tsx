import { ImageResponse } from "next/og";

// easyQ app icon, per claude-design/Logo-html: ink tile, white mark, lime dot.
// iOS applies its own corner mask, so the tile is full-bleed here.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0B0D12",
        }}
      >
        <svg width="108" height="108" viewBox="0 0 40 40" fill="none">
          <circle cx="18" cy="18" r="12.5" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M26.5 26.5L34 34" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <circle cx="18" cy="18" r="4" fill="#CDF83C" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
