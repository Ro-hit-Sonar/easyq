"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";

import { EasyQLogo } from "@/components/easyq-logo";
import { Button } from "@/components/ui/button";
import { useLive } from "@/hooks/use-live";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("") || "Q";

const TABS = [
  { label: "Overview", href: "/dashboard/overview" },
  { label: "Queues", href: "/dashboard" },
  { label: "Staff", href: "/dashboard/staff" },
  { label: "Settings", href: "/dashboard/settings" },
  { label: "Billing", href: "/dashboard/billing" },
];

/**
 * Admin top bar from the design: logo, org switcher, centred tab pills,
 * and the primary action plus avatar on the right.
 */
export function AppHeader({
  active = "Queues",
  userInitials = "NA",
  action,
}: {
  active?: string;
  userInitials?: string;
  action?: React.ReactNode;
}) {
  // The business name for the org pill; refreshed rarely, it only changes in Settings.
  const { data } = useLive(() => api.business.get(), 60_000);
  const orgName = data?.business.name ?? "Your business";
  const orgInitials = initials(orgName);
  return (
    <header className="sticky top-0 z-40 bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex min-h-16 max-w-[1600px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6 md:flex-nowrap md:py-0">
        <Link href="/" className="shrink-0">
          <EasyQLogo markClassName="h-5 w-5" />
        </Link>

        <button
          type="button"
          className="hidden h-9 items-center gap-2 rounded-full bg-white px-2 pr-3 text-label text-ink shadow-sm sm:flex"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo text-[0.625rem] font-semibold text-white">
            {orgInitials}
          </span>
          {orgName}
          <ChevronDown className="h-3.5 w-3.5 text-slate" />
        </button>

        <nav aria-label="Admin" className="order-last mx-auto flex w-full items-center gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-sm md:order-none md:w-auto">
          {TABS.map((tab) => (
            <Link
              key={tab.label}
              href={tab.href}
              aria-current={active === tab.label ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-full px-4 py-1.5 text-label transition-colors",
                active === tab.label
                  ? "bg-lime text-ink"
                  : "text-slate hover:text-ink"
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          {action ?? (
            <Button asChild variant="secondaryPill" size="sm36">
              <Link href="/counter">Open counter</Link>
            </Button>
          )}
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo text-[0.6875rem] font-semibold text-white">
            {userInitials}
          </span>
        </div>
      </div>
    </header>
  );
}
