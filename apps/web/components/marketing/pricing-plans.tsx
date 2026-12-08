"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/*
 * Plan features from `Pricing.dc.html`, rewritten for easyQ's free-tier rule:
 * customers follow a live ticket page and get web push alerts, never SMS or
 * WhatsApp.
 */
const STARTER = [
  "1 queue and 1 counter",
  "Live ticket page for customers",
  "QR poster and join page",
  "easyQ branding on join page",
];
const GROWTH = [
  "5 queues and 10 counters",
  "Web push turn alerts",
  "TV display screen",
  "Reports and customer ratings",
  "Your logo on the join page",
];
const BUSINESS = [
  "Unlimited queues and counters",
  "Many locations, one dashboard",
  "TV display screens",
  "Custom join domain",
  "Priority support",
];

const FAQS = [
  {
    q: "Do my customers need to download an app?",
    a: "No. They scan a QR code or open a link, join on a web page, and follow their place in line on that same page.",
  },
  {
    q: "How do customers know it's their turn?",
    a: "Their ticket page updates live as the line moves, and can send a push alert when they're called. No app needed.",
  },
  {
    q: "Can I use it at more than one location?",
    a: "Yes. Each location gets its own queues, counters and poster. Business plans add a view across all of them.",
  },
  {
    q: "Can I cancel anytime?",
    a: "Yes. Monthly plans stop at the end of the month and you keep your data for 30 days.",
  },
];

const CTA =
  "flex h-[52px] items-center justify-center rounded-full text-[16px] font-semibold text-ink";

function Features({ items, dark }: { items: string[]; dark?: boolean }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0 text-[15px]">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5">
          <span
            aria-hidden="true"
            className={cn("font-bold", dark ? "text-lime" : "text-[#3B4A00]")}
          >
            ✓
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

function PlanTitle({ name, blurb, dark }: { name: string; blurb: string; dark?: boolean }) {
  return (
    <span className="flex flex-col gap-1.5">
      <span className="text-[24px] font-semibold">{name}</span>
      <span className={cn("text-[15px]", dark ? "text-on-dark" : "text-slate")}>{blurb}</span>
    </span>
  );
}

/**
 * Page heading (passed in as `children`), billing toggle and the three plan
 * cards. The toggle sits inside the heading block, as in the frame.
 */
export function PricingPlans({ children }: { children: ReactNode }) {
  const [yearly, setYearly] = useState(false);

  const periodButton = (active: boolean) =>
    cn(
      "h-10 rounded-full border-0 px-[18px] text-[15px] font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-indigo",
      active ? "bg-ink text-white" : "bg-transparent text-ink",
    );

  return (
    <>
      <div className="flex max-w-[720px] flex-col items-center gap-5 text-center">
        {children}
        <div
          role="group"
          aria-label="Billing period"
          className="flex flex-wrap justify-center gap-1 rounded-full bg-white p-1"
        >
          <button
            type="button"
            aria-pressed={!yearly}
            onClick={() => setYearly(false)}
            className={periodButton(!yearly)}
          >
            Monthly
          </button>
          <button
            type="button"
            aria-pressed={yearly}
            onClick={() => setYearly(true)}
            className={periodButton(yearly)}
          >
            Yearly · 2 months free
          </button>
        </div>
      </div>

      <div className="grid w-full grid-cols-1 items-stretch gap-4 min-[901px]:grid-cols-3">
        <div className="flex flex-col gap-5 rounded-bento bg-white p-6 sm:p-8">
          <PlanTitle name="Starter" blurb="For one counter, trying it out" />
          <span className="text-[52px] font-semibold tracking-[-0.03em]">₹0</span>
          <Link href="/setup" className={cn(CTA, "bg-surface")}>
            Start free
          </Link>
          <Features items={STARTER} />
        </div>

        <div className="flex flex-col gap-5 rounded-bento bg-ink p-6 text-white sm:p-8">
          <span className="flex items-start justify-between gap-3">
            <PlanTitle name="Growth" blurb="For busy single locations" dark />
            <span className="shrink-0 rounded-full bg-lime px-3 py-1 text-[13px] font-semibold text-ink">
              Most popular
            </span>
          </span>
          <span className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-[52px] font-semibold tracking-[-0.03em]">
              {yearly ? "₹2,083" : "₹2,499"}
            </span>
            <span className="text-[15px] text-on-dark">
              {yearly ? "/ month, billed yearly" : "/ month"}
            </span>
          </span>
          <Link href="/setup" className={cn(CTA, "bg-lime")}>
            Start 14-day trial
          </Link>
          <Features items={GROWTH} dark />
        </div>

        <div className="flex flex-col gap-5 rounded-bento bg-white p-6 sm:p-8">
          <PlanTitle name="Business" blurb="For chains and large offices" />
          <span className="text-[52px] font-semibold tracking-[-0.03em]">Custom</span>
          <Link href="/contact" className={cn(CTA, "bg-surface")}>
            Book a demo
          </Link>
          <Features items={BUSINESS} />
        </div>
      </div>
    </>
  );
}

/** "Questions" accordion: one answer open at a time, the first open. */
export function PricingFaq() {
  const [open, setOpen] = useState(0);

  return (
    <div className="flex w-full max-w-[860px] flex-col gap-3">
      <h2 className="m-0 mb-2 text-center text-[32px] font-medium tracking-[-0.01em]">
        Questions
      </h2>
      {FAQS.map((faq, i) => {
        const isOpen = i === open;
        const panelId = `faq-${i}`;
        return (
          <div key={faq.q} className="overflow-hidden rounded-card bg-white">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpen(isOpen ? -1 : i)}
              className="flex w-full items-center justify-between gap-4 border-0 bg-white px-6 py-5 text-left text-[17px] font-semibold text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-indigo"
            >
              {faq.q}
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-[18px]"
              >
                {isOpen ? "−" : "+"}
              </span>
            </button>
            {isOpen && (
              <p id={panelId} className="m-0 px-6 pb-5 text-[16px] leading-[1.5] text-slate-2">
                {faq.a}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
