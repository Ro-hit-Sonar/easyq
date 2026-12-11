import type { Metadata, Viewport } from "next"
import { BackstagePage } from "@/components/recruiter/backstage/backstage-page"

export const metadata: Metadata = {
  title: "easyQ · Recruiter mode",
  description: "How easyQ is built, and why it's built this way: seven stops from the problem to the trade-offs.",
  // A hidden path for people arriving from the resume.
  robots: { index: false, follow: true },
}

export const viewport: Viewport = {
  themeColor: "#0B0D12",
}

export default function RecruiterPage() {
  return <BackstagePage />
}
