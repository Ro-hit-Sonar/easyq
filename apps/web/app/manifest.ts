import type { MetadataRoute } from "next"

/**
 * Makes easyQ installable. On iPhone, web push only works for a page added to the home screen,
 * so the ticket page guides customers there (components/customer/turn-alerts.tsx).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "easyQ",
    short_name: "easyQ",
    description: "Your place in line, without the line.",
    // No start_url on purpose: an app added from a ticket page then opens that ticket,
    // which is where the customer needs to be when the alert arrives.
    display: "standalone",
    background_color: "#0B0D12",
    theme_color: "#0B0D12",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
