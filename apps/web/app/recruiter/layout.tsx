import { JetBrains_Mono } from "next/font/google"

/** Code samples on the backstage page use JetBrains Mono; only this route loads it. */
const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono-rm",
  display: "swap",
})

export default function RecruiterLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={mono.variable}>
      {/* Dark under the page while it fades in, and on overscroll. */}
      <style>{"body{background:#0B0D12}"}</style>
      {children}
    </div>
  )
}
