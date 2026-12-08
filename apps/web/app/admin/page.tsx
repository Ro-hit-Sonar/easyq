import { redirect } from "next/navigation"

/** The admin screens live under /dashboard, which is protected. */
export default function AdminPage() {
  redirect("/dashboard")
}
