"use client"

import { LogOut } from "lucide-react"
import { useRouter } from "next/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { useAuth } from "./auth-provider"

export const initials = (name: string) =>
  name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("") || "Q"

const ROLE_LABEL = { owner: "Owner", manager: "Manager", staff: "Counter staff" } as const

/** The avatar on staff screens: who is signed in, their role, and Log out. */
export function AccountMenu({ className }: { className?: string }) {
  const { me, signOut } = useAuth()
  const router = useRouter()
  const logOut = async () => {
    await signOut()
    router.replace("/login")
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account"
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-full bg-indigo text-[0.6875rem] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo focus-visible:ring-offset-2",
          className,
        )}
      >
        {initials(me?.user.name || me?.user.email || "")}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 rounded-card">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate text-label text-ink">{me?.user.name || "Signed in"}</span>
          <span className="block truncate text-caption text-slate">{me?.user.email}</span>
          {me?.membership && (
            <span className="mt-1 block truncate text-caption text-slate">
              {ROLE_LABEL[me.membership.role]} · {me.membership.businessName}
            </span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void logOut()} className="gap-2">
          <LogOut className="h-4 w-4" /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
