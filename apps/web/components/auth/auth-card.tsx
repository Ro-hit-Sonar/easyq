import Link from "next/link"
import { EasyQLogo } from "@/components/easyq-logo"

/** The small centred card used by the callback, reset-password and invite pages. */
export function AuthCard({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-4 text-ink">
      <div className="w-full max-w-md rounded-panel bg-white p-8 sm:p-10">
        <Link href="/" aria-label="easyQ home">
          <EasyQLogo markClassName="h-5 w-5" />
        </Link>
        <h1 className="mt-8 text-h2">{title}</h1>
        {sub && <p className="mt-2 text-body text-slate">{sub}</p>}
        {children && <div className="mt-6">{children}</div>}
      </div>
    </div>
  )
}
