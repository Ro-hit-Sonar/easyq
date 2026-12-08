import Link from "next/link";

import { CtaBand, SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { cn } from "@/lib/utils";

export type LegalSection = { id: string; title: string; body: string };

const DOCS = [
  { key: "privacy", label: "Privacy", href: "/privacy" },
  { key: "terms", label: "Terms", href: "/terms" },
] as const;

/**
 * Shared layout for /privacy and /terms, from `Legal.dc.html`: a sidebar with
 * the Privacy/Terms switch and a table of contents, beside a white article.
 */
export function LegalPage({
  doc,
  title,
  updated,
  sections,
}: {
  doc: "privacy" | "terms";
  title: string;
  updated: string;
  sections: LegalSection[];
}) {
  return (
    <div className="bg-surface text-ink">
      <SiteHeader tone="solid" />

      <main className="shell flex flex-wrap items-start gap-8 px-5 pb-20 pt-10 sm:px-11 sm:pb-[120px] sm:pt-14">
        <nav
          aria-label="Legal"
          className="flex flex-[1_1_240px] flex-col gap-1.5 min-[881px]:sticky min-[881px]:top-6 min-[881px]:max-w-[300px]"
        >
          <span className="mb-4 flex gap-1 rounded-full bg-white p-1 text-[15px] font-semibold">
            {DOCS.map((d) => (
              <Link
                key={d.key}
                href={d.href}
                aria-current={d.key === doc ? "page" : undefined}
                className={cn(
                  "flex-grow rounded-full py-2 text-center text-ink",
                  d.key === doc && "bg-lime",
                )}
              >
                {d.label}
              </Link>
            ))}
          </span>
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-[12px] px-3 py-2 text-[15px] text-slate-2 hover:bg-white"
            >
              {s.title}
            </a>
          ))}
        </nav>

        <article className="box-border flex min-w-0 max-w-[760px] flex-[999_1_560px] flex-col gap-7 rounded-bento bg-white p-6 sm:p-11">
          <div className="flex flex-col gap-2.5">
            <h1 className="m-0 text-[clamp(36px,4vw,48px)] font-normal leading-[1.1] tracking-[-0.02em]">
              {title}
            </h1>
            <span className="text-[15px] text-slate">Last updated {updated}</span>
            <span className="flex items-start gap-2.5 rounded-field bg-warning px-3.5 py-3 text-[14px] leading-[1.4] text-[#6B4A00]">
              Template text for layout. Replace with your final policy after
              legal review.
            </span>
          </div>
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="flex scroll-mt-6 flex-col gap-2.5">
              <h2 className="m-0 text-[24px] font-semibold">{s.title}</h2>
              <p className="m-0 text-[17px] leading-[1.6] text-slate-2">{s.body}</p>
            </section>
          ))}
        </article>
      </main>

      <CtaBand />
      <SiteFooter />
    </div>
  );
}
