import type { Metadata } from "next";

import { ContactForm } from "@/components/marketing/contact-form";
import { CtaBand, SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Book a demo · easyQ",
  description:
    "A 20-minute call. We’ll set up a test queue for your place while we talk.",
};

/** Built from `Contact.dc.html`. The WhatsApp row became a response-time row. */
export default function ContactPage() {
  return (
    <div className="bg-surface text-ink">
      <SiteHeader tone="solid" activeLabel="Contact" />

      <main className="shell flex flex-wrap items-start gap-8 px-5 pb-20 pt-12 sm:px-11 sm:pb-[120px] sm:pt-[72px]">
        <div className="flex flex-[1_1_380px] flex-col gap-7 pt-3">
          <h1 className="m-0 text-[clamp(40px,5vw,72px)] font-medium leading-none tracking-[-0.03em]">
            Book a demo
          </h1>
          <p className="m-0 max-w-[460px] text-[18px] leading-[1.45] text-slate">
            A 20-minute call. We’ll set up a test queue for your place while we
            talk, so you can try it on your own phone.
          </p>

          <div className="flex max-w-[460px] flex-col gap-2.5">
            <div className="flex items-center gap-3.5 rounded-[20px] bg-white px-[18px] py-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0B0D12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 7l9 6 9-6" />
                </svg>
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-[13px] text-slate">Email</span>
                <a href="mailto:hello@easyq.in" className="text-[16px] font-semibold text-ink hover:underline">
                  hello@easyq.in
                </a>
              </span>
            </div>

            <div className="flex items-center gap-3.5 rounded-[20px] bg-white px-[18px] py-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-graphite">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-[13px] text-slate">Response time</span>
                <span className="text-[16px] font-semibold">Within one working day</span>
              </span>
            </div>
          </div>
        </div>

        <ContactForm />
      </main>

      <CtaBand />
      <SiteFooter />
    </div>
  );
}
