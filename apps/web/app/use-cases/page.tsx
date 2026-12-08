import type { Metadata } from "next";
import Link from "next/link";

import { CtaBand, SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Use cases · easyQ",
  description:
    "Clinics, banks, government offices, salons, restaurants and service centres: the same simple flow everywhere.",
};

const CASES = [
  {
    letter: "C",
    title: "Clinics and hospitals",
    body: "Patients wait in the car or café instead of a crowded room, and walk in when the doctor is ready.",
    tags: ["OPD", "Lab tests", "Pharmacy"],
  },
  {
    letter: "B",
    title: "Banks",
    body: "Separate queues for cash, accounts and loans, each with its own ticket letter and counters.",
    tags: ["Branches", "Service desks"],
  },
  {
    letter: "G",
    title: "Government offices",
    body: "Fair, first-come order that everyone can see on the display, with fewer arguments at the desk.",
    tags: ["Passports", "Licences"],
  },
  {
    letter: "S",
    title: "Salons and spas",
    body: "Walk-ins join from the door and get an alert on their phone when their stylist is free. No more crowded reception.",
    tags: ["Walk-ins", "Stylists"],
  },
  {
    letter: "R",
    title: "Restaurants",
    body: "Guests put their name down, take a walk, and get an alert on their phone when their table is ready.",
    tags: ["Waitlist", "Tables"],
  },
  {
    letter: "X",
    title: "Service centres",
    body: "Repairs and pickups move smoothly, with staff calling the next person from any counter.",
    tags: ["Repairs", "Pickups"],
  },
];

const STEPS = [
  {
    n: "01",
    title: "Set up your services",
    body: "Add what people come for and which counters handle it.",
  },
  {
    n: "02",
    title: "Print your poster",
    body: "Put the QR code where people line up today.",
  },
  {
    n: "03",
    title: "Call the next person",
    body: "Staff tap one button. The customer’s phone does the rest.",
  },
];

/** Built from `UseCases.dc.html`. The first card is lime, the rest white. */
export default function UseCasesPage() {
  return (
    <div className="bg-surface text-ink">
      <SiteHeader tone="solid" activeLabel="Use cases" />

      <main className="shell flex flex-col gap-14 px-5 pb-20 pt-12 sm:px-11 sm:pb-[120px] sm:pt-[72px]">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h1 className="m-0 max-w-[760px] text-[clamp(40px,5vw,72px)] font-medium leading-none tracking-[-0.03em]">
            Made for every place where people wait
          </h1>
          <p className="m-0 max-w-[420px] text-[18px] leading-[1.45] text-slate">
            Same simple flow everywhere: scan, wait anywhere, get called.
            Here’s how it fits your kind of place.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 min-[901px]:grid-cols-3">
          {CASES.map((c, i) => {
            const lime = i === 0;
            return (
              <div
                key={c.title}
                className={cn(
                  "box-border flex min-h-[300px] flex-col gap-4 rounded-bento p-7 text-ink",
                  lime ? "bg-lime" : "bg-white",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-[52px] w-[52px] items-center justify-center rounded-[16px] text-[22px] font-bold text-lime",
                    lime ? "bg-ink" : "bg-graphite",
                  )}
                >
                  {c.letter}
                </span>
                <h2 className="m-0 text-[26px] font-semibold tracking-[-0.01em]">
                  {c.title}
                </h2>
                <p
                  className={cn(
                    "m-0 text-[16px] leading-[1.45]",
                    lime ? "text-[#2A3300]" : "text-slate",
                  )}
                >
                  {c.body}
                </p>
                <ul className="m-0 mt-auto flex list-none flex-wrap gap-1.5 p-0">
                  {c.tags.map((tag) => (
                    <li
                      key={tag}
                      className={cn(
                        "rounded-full px-3 py-[5px] text-[13px] font-medium",
                        lime ? "bg-white/55" : "bg-surface",
                      )}
                    >
                      {tag}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <section className="flex flex-col gap-8 rounded-bento bg-ink p-6 text-white sm:p-12">
          <h2 className="m-0 text-[36px] font-medium tracking-[-0.02em]">
            Live in three steps
          </h2>
          <ol className="m-0 grid list-none grid-cols-1 gap-4 p-0 min-[901px]:grid-cols-3">
            {STEPS.map((step) => (
              <li
                key={step.n}
                className="flex flex-col gap-2.5 rounded-[24px] bg-graphite p-6"
              >
                <span className="text-[15px] font-bold text-lime">{step.n}</span>
                <span className="text-[22px] font-semibold">{step.title}</span>
                <span className="text-[15px] leading-[1.45] text-on-dark">
                  {step.body}
                </span>
              </li>
            ))}
          </ol>
          <Link
            href="/setup"
            className="flex h-14 items-center self-start rounded-full bg-lime px-[26px] text-[17px] font-semibold text-ink"
          >
            Create your queue
          </Link>
        </section>
      </main>

      <CtaBand />
      <SiteFooter />
    </div>
  );
}
