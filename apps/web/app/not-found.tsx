import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { EasyQLogo } from "@/components/easyq-logo";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <div className="shell px-5 py-6 sm:px-8">
        <Link href="/" className="inline-flex">
          <EasyQLogo markClassName="h-5 w-5" />
        </Link>

        <div className="photo-hero photo-scrim relative mt-6 flex min-h-[460px] items-center justify-center rounded-panel px-6 py-20 text-center">
          <div className="relative z-10">
            <span className="inline-flex rounded-full bg-lime px-3 py-1 text-caption font-semibold text-ink">
              404
            </span>
            <h1 className="mt-5 text-[2rem] font-medium tracking-tight text-white drop-shadow-sm sm:text-h1">
              This page left the queue
            </h1>
            <p className="mx-auto mt-3 max-w-md text-body text-white/85 drop-shadow-sm">
              The link may be old, or the queue it pointed at has been closed.
            </p>
            <Link
              href="/"
              className="mt-8 inline-flex items-center rounded-full bg-ink px-6 py-3 text-label text-white transition-colors hover:bg-graphite"
            >
              Back to home
            </Link>
          </div>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
}
