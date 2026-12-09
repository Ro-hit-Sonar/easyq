import { RequireAuth } from "@/components/auth/require-auth"
import { DemoBanner } from "@/components/auth/demo"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <DemoBanner />
      {children}
    </RequireAuth>
  )
}
