import type { Metadata } from "next";

import { PricingFaq, PricingPlans } from "@/components/marketing/pricing-plans";
import { CtaBand, SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Pricing · easyQ",
  description:
    "Start free with one queue. Upgrade when you add counters.",
};

/** Built from `Pricing.dc.html`. */
export default function PricingPage() {
  return (
    <div className="bg-surface text-ink">
      <SiteHeader tone="solid" activeLabel="Pricing" />

      <main className="shell flex flex-col items-center gap-12 px-5 pb-20 pt-12 sm:px-11 sm:pb-[120px] sm:pt-[72px]">
        <PricingPlans>
          <h1 className="m-0 text-[clamp(40px,5vw,72px)] font-medium leading-none tracking-[-0.03em]">
            Pricing that grows with your queue
          </h1>
          <p className="m-0 text-[18px] leading-[1.45] text-slate">
            Start free with one queue. Upgrade when you add counters.
          </p>
        </PricingPlans>
        <PricingFaq />
      </main>

      <CtaBand />
      <SiteFooter />
    </div>
  );
}
