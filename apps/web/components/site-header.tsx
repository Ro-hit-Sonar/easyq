"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import { EasyQMark } from "@/components/easyq-logo";
import { cn } from "@/lib/utils";

/** Links from `SiteNav.dc.html`. Pages mark themselves with `activeLabel`. */
const NAV_LINKS = [
  { label: "Product", href: "/" },
  { label: "Use cases", href: "/use-cases" },
  { label: "Pricing", href: "/pricing" },
  { label: "Contact", href: "/contact" },
] as const;

export type SiteNavLabel = (typeof NAV_LINKS)[number]["label"];

/**
 * The marketing nav from `Main.dc.html`: a white logo pill with the lime
 * mark tile, a translucent pill of links, and Log in / Get started on the
 * right. It sits *inside* the hero photo rather than fixed over the page,
 * exactly as the export has it. The link pill drops below 820px.
 */
export function SiteHeader({
  activeLabel,
  tone = "over-photo",
}: {
  /** The link drawn with the lime pill; omit on pages outside the nav. */
  activeLabel?: SiteNavLabel;
  /** "solid" gives it a surface background for pages with no hero photo. */
  tone?: "over-photo" | "solid";
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={cn("relative z-20", tone === "solid" && "bg-surface")}>
      <header className="shell flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-7 sm:py-6">
        <Link
          href="/"
          aria-label="easyQ home"
          className="flex h-12 items-center gap-2.5 rounded-full bg-white py-0 pl-2 pr-[18px] text-ink"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-lime">
            <EasyQMark className="h-5 w-5 text-ink" strokeWidth={4.3} />
          </span>
          <span className="text-[20px] font-semibold tracking-[-0.03em]">
            easyQ
          </span>
        </Link>

        <nav
          aria-label="Main"
          className="hidden h-12 items-center gap-1 rounded-full bg-white/90 px-1.5 min-[821px]:flex"
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              aria-current={activeLabel === link.label ? "page" : undefined}
              className={cn(
                "rounded-full px-4 py-2.5 text-[15px] font-medium text-ink transition-colors",
                activeLabel === link.label ? "bg-lime" : "hover:text-indigo",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="flex h-12 items-center rounded-full bg-white px-5 text-[15px] font-semibold text-ink"
          >
            Log in
          </Link>
          <Link
            href="/setup"
            className="flex h-12 items-center rounded-full bg-ink px-[22px] text-[15px] font-semibold text-white"
          >
            Get started
          </Link>
          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink min-[821px]:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </header>

      {menuOpen && (
        <div className="shell px-5 sm:px-7 min-[821px]:hidden">
          <nav
            aria-label="Main"
            className="mb-4 rounded-panel bg-white p-2"
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                aria-current={activeLabel === link.label ? "page" : undefined}
                className={cn(
                  "block rounded-field px-4 py-3 text-[15px] font-medium text-ink",
                  activeLabel === link.label ? "bg-lime" : "hover:bg-surface",
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </div>
  );
}
