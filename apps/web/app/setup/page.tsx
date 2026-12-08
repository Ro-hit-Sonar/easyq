import type { Metadata } from "next"
import { SetupFlow } from "@/components/setup/setup-flow"

export const metadata: Metadata = { title: "Set up · easyQ" }

export default function SetupPage() {
  return <SetupFlow />
}
