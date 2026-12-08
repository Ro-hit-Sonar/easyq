import Link from "next/link";

import { EasyQMark } from "@/components/easyq-logo";

const PRODUCT_LINKS = [
  { label: "Product", href: "/#product" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Use cases", href: "/#use-cases" },
  { label: "Pricing", href: "/#pricing" },
  { label: "Contact", href: "/about" },
];

const META_LINKS = [
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/rohittkumardev/",
    external: true,
  },
  { label: "Instagram", href: "https://www.instagram.com/", external: true },
  { label: "Privacy", href: "/about" },
  { label: "Terms", href: "/about" },
];

const GUIDE = "pointer-events-none absolute border-dashed border-ink/30";

/** The "Your turn is next." photo band that precedes the footer. */
export function CtaBand() {
  return (
    <section className="shell box-border px-5 py-20 sm:px-11 sm:py-[120px]">
      <div className="photo-hero photo-scrim relative flex h-[460px] items-center justify-center overflow-hidden rounded-bento">
        <div className="relative z-10 flex flex-col items-center gap-[22px] px-6 text-center">
          <h2 className="m-0 text-[clamp(32px,3.6vw,52px)] font-medium tracking-[-0.02em] text-white">
            Your turn is next.
          </h2>
          <span className="flex h-11 items-center gap-2.5 rounded-full bg-lime py-0 pl-2 pr-[18px] text-[15px] font-semibold text-ink">
            <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-ink">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
            </span>
            Now serving A-27
          </span>
        </div>
      </div>
    </section>
  );
}

/**
 * The lime footer from `Footer.dc.html`: an oversized lockup sitting on
 * dashed construction guides, over a thin link bar.
 */
export function SiteFooter() {
  return (
    <footer className="relative flex min-h-[702px] flex-col bg-lime text-ink">
      <div className="relative flex flex-grow items-center justify-center overflow-hidden py-16">
        <div
          className="relative flex items-center gap-7"
          role="img"
          aria-label="easyQ"
        >
          {/* Horizontal guides through the cap height, midline and baseline */}
          <span
            aria-hidden="true"
            className={`${GUIDE} -left-[2000px] -right-[2000px] top-0 border-t`}
          />
          <span
            aria-hidden="true"
            className={`${GUIDE} -left-[2000px] -right-[2000px] top-1/2 border-t`}
          />
          <span
            aria-hidden="true"
            className={`${GUIDE} -left-[2000px] -right-[2000px] top-full border-t`}
          />
          {/* Vertical guides at the mark's edges and the wordmark's stem */}
          <span
            aria-hidden="true"
            className={`${GUIDE} -top-[600px] -bottom-[600px] left-0 border-l`}
          />
          <span
            aria-hidden="true"
            className={`${GUIDE} -top-[600px] -bottom-[600px] left-[52px] border-l`}
          />
          <span
            aria-hidden="true"
            className={`${GUIDE} -top-[600px] -bottom-[600px] left-[104px] border-l`}
          />
          <span
            aria-hidden="true"
            className={`${GUIDE} -top-[600px] -bottom-[600px] left-[132px] border-l`}
          />
          <span
            aria-hidden="true"
            className={`${GUIDE} -top-[600px] -bottom-[600px] right-0 border-l`}
          />

          <EasyQMark
            className="relative h-[72px] w-[72px] shrink-0 text-ink sm:h-[104px] sm:w-[104px]"
            dot="ink"
          />
          <span className="relative text-[clamp(64px,8vw,112px)] font-semibold leading-[0.9] tracking-[-0.03em]">
            easyQ
          </span>
        </div>
      </div>

      <div className="shell px-5 sm:px-11">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 border-t border-ink pb-9 pt-7 text-[15px]">
          <span>© 2026 easyQ. All rights reserved.</span>

          <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-2">
            {PRODUCT_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="font-medium hover:underline"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <span className="flex flex-wrap gap-x-5 gap-y-2">
            {META_LINKS.map((link) =>
              link.external ? (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.label}
                  href={link.href}
                  className="hover:underline"
                >
                  {link.label}
                </Link>
              ),
            )}
          </span>
        </div>
      </div>
    </footer>
  );
}
