import { RequireAuth } from "@/components/auth/require-auth"

export default function CounterLayout({ children }: { children: React.ReactNode }) {
  return <RequireAuth>{children}</RequireAuth>
}
