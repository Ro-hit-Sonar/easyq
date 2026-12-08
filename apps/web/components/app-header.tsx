"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";

import { EasyQLogo } from "@/components/easyq-logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Overview", href: "/dashboard" },
  { label: "Queues", href: "/dashboard" },
  { label: "Staff", href: "/dashboard" },
  { label: "Settings", href: "/dashboard" },
  { label: "Billing", href: "/dashboard" },
];

/**
 * Admin top bar from the design: logo, org switcher, centred tab pills,
 * and the primary action plus avatar on the right.
 */
export function AppHeader({
  active = "Queues",
  orgName = "City Clinic",
  orgInitials = "CC",
  userInitials = "NA",
  action,
}: {
  active?: string;
  orgName?: string;
  orgInitials?: string;
  userInitials?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-40 bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-6">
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

        <nav className="mx-auto hidden items-center gap-1 rounded-full bg-white p-1 shadow-sm md:flex">
          {TABS.map((tab) => (
            <Link
              key={tab.label}
              href={tab.href}
              className={cn(
                "rounded-full px-4 py-1.5 text-label transition-colors",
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
