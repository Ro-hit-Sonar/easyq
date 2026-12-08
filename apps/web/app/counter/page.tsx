import type { Metadata } from "next"
import { CounterScreen } from "@/components/counter/counter-screen"

export const metadata: Metadata = { title: "Counter · easyQ" }

export default function CounterPage() {
  return <CounterScreen />
}
