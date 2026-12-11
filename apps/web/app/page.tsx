"use client";

import { useState } from "react";
import Link from "next/link";

import { SiteHeader } from "@/components/site-header";
import { CtaBand, SiteFooter } from "@/components/site-footer";
import { IntroVideo, playIntroVideo } from "@/components/marketing/intro-video";
import { TryDemoButton } from "@/components/auth/demo";
import { RecruiterTicket } from "@/components/recruiter/recruiter-ticket";
import {
  AverageWaitChip,
  BentoPhone,
  BusyHoursPhone,
  ControlRoomMock,
  CounterBoard,
  DashboardMock,
  HandPhone,
  MyTicketsPhone,
  PushAlertMock,
  QrPosterMock,
  TicketHistoryMock,
  WaitTrendCard,
} from "@/components/marketing/device-mocks";
import { cn } from "@/lib/utils";

/** Section heading, shared by Intro and Showcase: clamp(36,3.4vw,48)/1.1, weight 400. */
function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="m-0 text-[clamp(36px,3.4vw,48px)] font-normal leading-[1.1] tracking-[-0.02em]">
      {children}
    </h2>
  );
}

/** Lead paragraph: bold opening clause, rest in the muted lead grey. */
function Lead({ bold, children }: { bold: string; children: React.ReactNode }) {
  return (
    <p className="m-0 text-[18px] leading-[1.45]">
      {bold} <span className="text-lead">{children}</span>
    </p>
  );
}

/** Small two-line caption used beside the Showcase panels. */
function Caption({
  title,
  body,
  className,
}: {
  title: string;
  body: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex max-w-[360px] flex-col gap-1.5 text-[16px] leading-[1.45]",
        className
      )}
    >
      <span>{title}</span>
      <span className="text-lead">{body}</span>
    </div>
  );
}

/** A numbered "How it works" step: number chip, title, one-line body. */
function Step({
  n,
  title,
  body,
  dark = false,
  className,
}: {
  n: string;
  title: string;
  body: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex max-w-[320px] flex-col gap-3", className)}>
      <span
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-semibold",
          dark ? "bg-lime text-ink" : "bg-ink text-white"
        )}
      >
        {n}
      </span>
      <span
        className={cn(
          "text-[26px] font-semibold leading-[1.15] tracking-[-0.01em]",
          dark && "text-white"
        )}
      >
        {title}
      </span>
      <span
        className={cn(
          "text-[16px] leading-[1.45]",
          dark ? "text-on-dark" : "text-lead"
        )}
      >
        {body}
      </span>
    </div>
  );
}

export default function HomePage() {
  const [view, setView] = useState<"app" | "website">("app");

  return (
    <div className="bg-surface text-ink">
      {/* ======================================================= 1 · Hero */}
      <section
        className="photo-hero relative flex flex-col overflow-hidden"
        style={{ minHeight: "min(100vh, 900px)" }}
      >
        <SiteHeader activeLabel="Product" />

        <div className="shell relative flex flex-grow flex-col items-center gap-6 px-6 pb-8 pt-[86px] text-center">
          <h1 className="m-0 max-w-[980px] whitespace-pre-line text-[clamp(44px,6.4vw,92px)] font-medium leading-none tracking-[-0.035em] text-ink">
            {"Your place in line,\nwithout the line."}
          </h1>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/setup"
              className="flex h-14 items-center gap-2.5 rounded-full bg-lime py-0 pl-[26px] pr-3 text-[17px] font-semibold text-ink"
            >
              Create your queue
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14" />
                  <path d="M13 6l6 6-6 6" />
                </svg>
              </span>
            </Link>
            <TryDemoButton />
            <a
              href="#how-it-works"
              className="flex h-14 items-center rounded-full bg-white px-[26px] text-[17px] font-semibold text-ink"
            >
              See how it works
            </a>
          </div>
        </div>

        <div className="shell relative flex flex-wrap items-end justify-center gap-4 px-5 pb-5 sm:px-7 sm:pb-7 min-[821px]:justify-between">
          <div className="flex items-center gap-3.5 rounded-bento bg-white/[0.92] py-3.5 pl-3.5 pr-[22px] backdrop-blur-sm">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-lime">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0B0D12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 9V6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6z" />
                <path d="M14 5v14" />
              </svg>
            </span>
            <span className="flex flex-col gap-0.5 text-left">
              <span className="text-[13px] font-medium text-slate">Now serving</span>
              <span className="text-[22px] font-bold tracking-[-0.01em]">A-27</span>
            </span>
          </div>

          <div className="flex items-center gap-4 rounded-bento bg-ink py-3.5 pl-[22px] pr-3.5 text-white">
            <span className="flex flex-col gap-1.5 text-left">
              <span className="text-[17px] font-semibold">You&rsquo;re 4th in line</span>
              <span className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-1.5 w-[22px] rounded-full bg-bar-off" />
                <span className="h-1.5 w-[22px] rounded-full bg-bar-off" />
                <span className="h-1.5 w-[22px] rounded-full bg-bar-off" />
                <span className="h-1.5 w-[22px] rounded-full bg-lime" />
                <span className="h-1.5 w-[22px] rounded-full bg-bar-rest" />
              </span>
              <span className="text-[13px] text-on-dark">
                About 6 min · we&rsquo;ll notify you
              </span>
            </span>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#22262F]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
            </span>
          </div>
        </div>

        <RecruiterTicket />
      </section>

      {/* ====================================================== 2 · Intro */}
      <section
        id="product"
        className="shell box-border flex flex-wrap items-start justify-between gap-8 px-5 py-20 sm:px-11 sm:py-[120px]"
      >
        <div className="flex max-w-[560px] flex-col gap-10">
          <SectionHeading>Meet easyQ</SectionHeading>
          <Lead bold="Queue management that respects everyone&rsquo;s time.">
            Customers wait wherever they like, and your team serves them one by
            one.
          </Lead>
        </div>

        {/* The pitch for the film. The chapter index lives with the player
            itself, just above the panel. */}
        <div className="flex max-w-[420px] flex-col items-start gap-4 rounded-panel bg-white p-7">
          <span className="flex items-center gap-2 rounded-full bg-lime px-3 py-1 text-[13px] font-semibold text-ink">
            <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-ink" />
            The film · 45 seconds
          </span>
          <p className="m-0 text-[22px] font-semibold leading-[1.25] tracking-[-0.01em]">
            Watch a queue disappear.
          </p>
          <p className="m-0 text-[16px] leading-[1.45] text-lead">
            One scan, one text, one tap at the counter — the whole loop, start
            to finish, in less time than it takes to find a seat.
          </p>
          <button
            type="button"
            onClick={() => playIntroVideo(0)}
            className="mt-1 flex h-14 items-center gap-2.5 rounded-full bg-lime py-0 pl-[26px] pr-3 text-[17px] font-semibold text-ink transition-transform hover:scale-[1.02]"
          >
            Play with sound
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#CDF83C" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </button>
        </div>
      </section>

      <IntroVideo />

      {/* ====================================================== 3 · Bento */}
      <section
        id="how-it-works"
        className="shell box-border px-5 py-20 sm:px-11 sm:py-[104px]"
      >
        <div className="mb-12 flex flex-wrap items-end justify-between gap-8 sm:mb-16">
          <div className="flex max-w-[560px] flex-col gap-10">
            <SectionHeading>How it works</SectionHeading>
            <Lead bold="Four steps, no app to install.">
              Customers join from their phone and come back when it&rsquo;s
              their turn.
            </Lead>
          </div>
        </div>

        <div className="grid gap-4 min-[821px]:grid-cols-2">
          <div className="flex flex-col justify-between gap-8 overflow-hidden rounded-bento bg-white p-7 sm:flex-row sm:items-center sm:p-9 min-[821px]:col-start-1 min-[821px]:row-start-1 min-[821px]:min-h-[360px]">
            <Step
              n="01"
              title="Scan to join"
              body="Customers scan the QR at your door or counter and pick a service. No app, no sign-up."
            />
            <div className="flex justify-center sm:pr-2">
              <QrPosterMock />
            </div>
          </div>

          <div className="relative min-h-[720px] overflow-hidden rounded-bento bg-[#0A0A0A] min-[821px]:col-start-2 min-[821px]:row-span-2 min-[821px]:row-start-1 min-[821px]:min-h-[596px]">
            <Step
              n="02"
              title="Wait anywhere"
              body="A live ticket shows their place in line and an honest wait time. Grab a coffee."
              dark
              className="relative z-10 p-7 sm:p-9 min-[821px]:max-w-[260px]"
            />
            <div className="absolute inset-0 top-[170px] min-[821px]:top-0">
              <BentoPhone />
            </div>
          </div>

          <div className="flex flex-col gap-6 overflow-hidden rounded-bento bg-indigo-100 p-7 sm:p-9 min-[821px]:col-start-1 min-[821px]:row-start-2">
            <Step
              n="03"
              title="Get a heads-up"
              body="A web push alert arrives when they're almost up, even with the page closed."
            />
            <PushAlertMock />
          </div>

          <div className="mark-dark relative flex h-[460px] items-center justify-center overflow-hidden rounded-bento min-[821px]:col-span-2 min-[821px]:row-start-3">
            <span className="absolute left-7 top-7 flex items-center gap-2 text-[14px] font-semibold text-on-dark sm:left-9 sm:top-9">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-lime text-[13px] text-ink">04</span>
              Walk up
            </span>
            <div className="relative flex flex-col items-center gap-[22px] px-6 text-center">
              <span aria-hidden="true" className="mb-1.5 flex items-center gap-3.5">
                {[0, 1, 2].map((i) => (
                  <span key={`a${i}`} className="h-[22px] w-[22px] rounded-full bg-[#3A3D46]" />
                ))}
                <span className="h-10 w-10 rounded-full bg-lime shadow-[0_0_0_8px_rgba(205,248,60,0.18)]" />
                {[0, 1, 2].map((i) => (
                  <span key={`b${i}`} className="h-[22px] w-[22px] rounded-full bg-indigo" />
                ))}
              </span>
              <span className="text-[clamp(32px,3.6vw,52px)] font-medium tracking-[-0.02em] text-white">
                Your turn is next.
              </span>
              <span className="flex h-11 items-center gap-2.5 rounded-full bg-lime py-0 pl-2 pr-[18px] text-[15px] font-semibold">
                <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-ink">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                  </svg>
                </span>
                Now serving A-27
              </span>
              <span className="max-w-[440px] text-[16px] leading-[1.45] text-on-dark">
                Your team calls the next number with one tap. It shows up on
                their phone and on the screen in the room at the same time.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================== 4 · Showcase */}
      <section
        id="use-cases"
        className="shell box-border flex flex-col gap-16 px-5 py-20 sm:px-11 sm:py-[120px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-8">
          <div className="flex max-w-[560px] flex-col gap-10">
            <SectionHeading>Built for every screen</SectionHeading>
            <Lead bold="Clean, calm, mobile first.">
              Customers track their turn on their phone while your team runs the
              queue from the desktop.
            </Lead>
          </div>
          <div role="group" aria-label="Choose a view" className="flex gap-1.5">
            {(["app", "website"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={cn(
                  "h-11 rounded-full px-5 text-[16px] font-semibold text-ink",
                  view === v ? "bg-lime" : "bg-mist"
                )}
              >
                {v === "app" ? "App" : "Website"}
              </button>
            ))}
          </div>
        </div>

        {view === "app" ? (
          <div className="flex flex-col gap-24">
            {/* Hand phone over the video card, with the wait chip at left */}
            <div className="relative h-[700px] overflow-hidden">
              <div className="absolute left-0 top-[110px] hidden h-[200px] w-[32%] overflow-hidden rounded-panel bg-mist min-[821px]:block">
                <AverageWaitChip />
              </div>

              <div className="absolute bottom-0 left-0 right-0 top-[300px] rounded-panel bg-[#0A0A0A] min-[821px]:left-[26%]">
                <button
                  type="button"
                  aria-label="Play the easyQ video"
                  onClick={() => playIntroVideo()}
                  className="absolute bottom-7 left-7 flex h-14 w-14 items-center justify-center rounded-full bg-[#2A2C31]"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="#FFFFFF" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </button>
              </div>

              <div className="absolute left-[calc(50%-274px)] top-[-60px] h-[822px] w-[548px] min-[821px]:left-[calc(62%-274px)]">
                <HandPhone />
              </div>
            </div>

            {/* Busy hours + counter board */}
            <div className="grid items-start gap-4 min-[821px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
              <div className="mark-lime relative h-[540px] overflow-hidden rounded-panel">
                <BusyHoursPhone />
              </div>
              <CounterBoard />
            </div>

            {/* Flow caption + My tickets */}
            <div className="grid items-end gap-4 min-[821px]:grid-cols-2">
              <Caption
                title="Designing the flow behind the queue."
                body="Clear steps for joining, waiting and getting called, so nobody has to ask where they stand."
                className="pb-14 min-[821px]:pl-[12%]"
              />
              <div className="mark-indigo relative h-[560px] overflow-hidden rounded-panel">
                <MyTicketsPhone />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-[120px]">
            {/* Wide dashboard, bleeding off the left edge */}
            <div className="relative -ml-5 h-[620px] w-[calc(80%+20px)] overflow-hidden rounded-r-panel bg-[#ECECEC] sm:-ml-11 sm:w-[calc(80%+44px)]">
              <DashboardMock />
            </div>

            {/* Control room */}
            <div className="grid items-center gap-4 min-[821px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <Caption
                title="A calm control room."
                body="Staff see who's waiting, who's next and how long it's taking, all on one screen."
                className="min-[821px]:pl-[16%]"
              />
              <div className="mark-indigo relative h-[520px] overflow-hidden rounded-panel">
                <ControlRoomMock />
              </div>
            </div>

            {/* Ticket history + trend, with the fairness caption */}
            <div className="flex flex-col gap-20">
              <div className="grid items-end gap-4 min-[821px]:grid-cols-2">
                <div className="flex flex-wrap items-start gap-4">
                  <div className="relative h-[400px] flex-[1_1_360px] overflow-hidden rounded-panel bg-mist">
                    <TicketHistoryMock />
                  </div>
                  <WaitTrendCard />
                </div>
                <Caption
                  title="Fair by design."
                  body="Every ticket is served in order and logged, so you can show customers exactly where they stand."
                  className="pb-10 min-[821px]:pl-[22%]"
                />
              </div>

              <Caption
                title="Every counter in sync."
                body="Open, pause or transfer a counter and the whole queue updates instantly, for staff and customers alike."
                className="max-w-[400px] min-[821px]:pl-[4%]"
              />
            </div>
          </div>
        )}
      </section>

      {/* ===================================================== 5 · Footer */}
      <CtaBand />
      <SiteFooter />
    </div>
  );
}
