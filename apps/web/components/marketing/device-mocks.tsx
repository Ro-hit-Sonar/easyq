/**
 * Device and dashboard mockups for the marketing page. Every size, colour
 * and radius here is lifted from the design export in `Full website-html/`
 * (Bento.dc.html and Showcase.dc.html) rather than approximated.
 */

const BAR_VALUES = [
  12, 18, 26, 34, 42, 55, 63, 58, 70, 82, 90, 76, 68, 60, 72, 84, 95, 88, 74,
  60, 48, 36, 28, 18,
];

/** Export's rule: index 16 is the lime "now" bar, then three indigo tints. */
const barColor = (value: number, index: number) =>
  index === 16
    ? "#CDF83C"
    : value >= 80
      ? "#3D4BC4"
      : value >= 55
        ? "#8F98E3"
        : "#C3C8F1";

const HISTORY: Array<[string, string, string, string, string]> = [
  ["09:12", "A-14", "Served", "Counter 1", "4 min"],
  ["09:20", "A-15", "Served", "Counter 2", "6 min"],
  ["09:31", "A-16", "No-show", "Counter 1", "–"],
  ["09:38", "A-17", "Served", "Counter 3", "5 min"],
  ["09:44", "A-18", "Transferred", "Counter 2", "3 min"],
  ["09:52", "A-19", "Served", "Counter 1", "7 min"],
  ["10:03", "A-20", "Served", "Counter 2", "6 min"],
  ["10:11", "A-21", "Served", "Counter 3", "4 min"],
];

const statusTone = (status: string) =>
  status === "Served"
    ? { bg: "#E6F7B8", ink: "#3B4A00" }
    : status === "No-show"
      ? { bg: "#FBE1DE", ink: "#8A2418" }
      : { bg: "#DADDF7", ink: "#1E2A8A" };

const BellIcon = ({ size = 16, stroke = "#FFFFFF" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={stroke}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </svg>
);

/* ------------------------------------------------------------------ Bento */

/* A decorative 21×21 QR-style pattern (not a real code): three finder squares
   plus a fixed scatter of modules. */
const QR_SIZE = 21;
const QR_MODULES: [number, number][] = (() => {
  const cells: [number, number][] = [];
  const inFinder = (x: number, y: number) =>
    (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
  for (let y = 0; y < QR_SIZE; y++) {
    for (let x = 0; x < QR_SIZE; x++) {
      if (inFinder(x, y)) continue;
      // Deterministic pseudo-random fill, roughly half the modules.
      if (((x * 7 + y * 13 + x * y * 3) % 5) % 2 === 0) cells.push([x, y]);
    }
  }
  return cells;
})();

function QrFinder({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x + 0.5} y={y + 0.5} width="6" height="6" rx="1.4" fill="none" stroke="#0B0D12" strokeWidth="1" />
      <rect x={x + 2} y={y + 2} width="3" height="3" rx="0.8" fill="#0B0D12" />
    </g>
  );
}

/** The table-top QR poster a business prints: "Scan to join the queue". */
export function QrPosterMock() {
  return (
    <div className="flex w-[220px] rotate-[-4deg] flex-col items-center gap-3.5 rounded-card bg-surface p-5 shadow-[0_24px_48px_-24px_rgba(11,13,18,0.35)]">
      <span className="text-[13px] font-medium text-slate">City Clinic · Reception</span>
      <div className="rounded-field bg-white p-3">
        <svg
          width="132"
          height="132"
          viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`}
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          {QR_MODULES.map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0B0D12" />
          ))}
          <QrFinder x={0} y={0} />
          <QrFinder x={14} y={0} />
          <QrFinder x={0} y={14} />
          <rect x="8.5" y="8.5" width="4" height="4" rx="1" fill="#CDF83C" />
        </svg>
      </div>
      <span className="text-[17px] font-semibold tracking-[-0.01em]">Scan to join the queue</span>
    </div>
  );
}

/** A lock-screen web push notification: "You're almost up". */
export function PushAlertMock() {
  return (
    <div className="flex w-full max-w-[340px] items-start gap-3 rounded-card bg-white/[0.94] p-3.5 shadow-[0_18px_40px_-20px_rgba(11,13,18,0.4)]">
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-chip bg-lime">
        <svg width="20" height="20" viewBox="0 0 40 40" fill="none" stroke="#0B0D12" strokeWidth="4.6" strokeLinecap="round" aria-hidden="true">
          <circle cx="18" cy="18" r="12.5" />
          <path d="M26.5 26.5L34 34" />
        </svg>
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-center justify-between gap-3 text-[13px] text-slate">
          <span className="font-semibold text-ink">easyQ</span>
          now
        </span>
        <span className="text-[15px] font-semibold">You&rsquo;re almost up · A-31</span>
        <span className="text-[13px] leading-[1.35] text-slate">
          2 people ahead of you. Head back to City Clinic.
        </span>
      </span>
    </div>
  );
}

/** The tilted phone on the black bento card: now-serving + your-ticket. */
export function BentoPhone() {
  return (
    <div className="absolute right-[-36px] top-16 box-border h-[740px] w-[360px] rotate-[-9deg] rounded-[60px] border-2 border-[#4A4C52] bg-bezel p-3">
      <div className="flex h-full w-full flex-col gap-3.5 rounded-[48px] bg-[#F4F4F2] px-[22px] pb-[22px] pt-16">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[18px] font-bold tracking-[-0.02em]">
            <span className="flex h-[26px] w-[26px] items-center justify-center rounded-chip bg-lime">
              <svg
                width="16"
                height="16"
                viewBox="0 0 40 40"
                fill="none"
                stroke="#0B0D12"
                strokeWidth="4.6"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="18" cy="18" r="12.5" />
                <path d="M26.5 26.5L34 34" />
              </svg>
            </span>
            easyQ
          </span>
          <span className="text-[13px] font-medium text-slate">City Clinic</span>
        </div>

        <div className="flex flex-col gap-1.5 rounded-card bg-ink p-5 text-white">
          <span className="text-[13px] text-on-dark">Now serving</span>
          <span className="text-[48px] font-semibold leading-none tracking-[-0.02em]">
            A-27
          </span>
        </div>

        <div className="flex flex-col gap-2.5 rounded-card bg-white px-5 py-[18px]">
          <span className="text-[13px] text-slate">Your ticket A-31</span>
          <span className="text-[22px] font-semibold">You&rsquo;re 4th in line</span>
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="h-1.5 flex-grow rounded-full bg-ink" />
            <span className="h-1.5 flex-grow rounded-full bg-ink" />
            <span className="h-1.5 flex-grow rounded-full bg-ink" />
            <span className="h-1.5 flex-grow rounded-full bg-lime" />
            <span className="h-1.5 flex-grow rounded-full bg-[#E2E2E2]" />
          </span>
          <span className="text-[13px] text-slate">
            About 6 min · we&rsquo;ll notify you
          </span>
        </div>

        <span className="flex h-[52px] items-center justify-center rounded-full bg-lime text-[16px] font-semibold">
          I&rsquo;m on my way
        </span>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- Showcase */

/** The "Average wait today" carousel chip that peeks in from the left. */
export function AverageWaitChip() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 overflow-hidden">
      <div className="flex w-full items-center justify-center gap-3">
        <span
          aria-hidden="true"
          className="-ml-[30px] h-[72px] w-14 shrink-0 rounded-[18px] bg-[#F4F4F4]"
        />
        <div className="flex h-[72px] shrink-0 items-center gap-3.5 rounded-[18px] bg-[#F7F7F7] py-0 pl-3.5 pr-[18px]">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lime">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#0B0D12"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="text-[14px] text-slate">Average wait today</span>
            <span className="text-[17px] font-semibold">6 min</span>
          </span>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#4A4F5A"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="ml-[18px]"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
        </div>
        <span
          aria-hidden="true"
          className="-mr-[30px] h-[72px] w-14 shrink-0 rounded-[18px] bg-[#F4F4F4]"
        />
      </div>
      <span aria-hidden="true" className="flex items-center gap-[5px]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#A0A3AA]" />
        <span className="h-1.5 w-[22px] rounded-full bg-ink" />
        <span className="h-1.5 w-1.5 rounded-full bg-[#A0A3AA]" />
      </span>
    </div>
  );
}

/**
 * The hand-held phone: a live HTML screen with the photographic hand PNG
 * laid over it (the PNG's screen area is transparent).
 */
export function HandPhone() {
  return (
    <div className="absolute h-[822px] w-[548px]">
      <div className="absolute left-[204px] top-[84px] h-[563px] w-[251px] overflow-hidden rounded-[34px] bg-white">
        <div className="relative flex h-full w-full flex-col gap-3 overflow-hidden bg-white px-4 pt-[52px]">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-[14px] font-semibold">
              <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-indigo text-[11px] font-bold text-white">
                AK
              </span>
              Hi, Aarav
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EDEDED]">
              <BellIcon size={15} stroke="#0B0D12" />
            </span>
          </div>

          <div className="flex flex-col items-center gap-0.5">
            <span className="text-[11px] text-slate">Wait time at City Clinic</span>
            <span className="text-[16px] font-bold">6 min</span>
          </div>

          <div className="relative h-[92px]">
            <svg
              viewBox="0 0 228 92"
              aria-hidden="true"
              preserveAspectRatio="none"
              className="absolute -left-4 h-full w-[calc(100%+32px)]"
            >
              <path
                d="M0 80 C20 70 34 58 52 60 C72 62 82 34 104 30 C126 26 134 52 150 50 C168 48 178 18 200 16 C214 14 222 24 228 30 L228 92 L0 92 Z"
                fill="#D6DAF6"
              />
              <path
                d="M0 80 C20 70 34 58 52 60 C72 62 82 34 104 30 C126 26 134 52 150 50 C168 48 178 18 200 16 C214 14 222 24 228 30"
                fill="none"
                stroke="#3D4BC4"
                strokeWidth="2"
              />
            </svg>
            <span className="absolute left-1/2 top-0.5 -translate-x-1/2 rounded-chip bg-indigo px-2 py-[3px] text-center text-[10px] font-semibold leading-[1.2] text-white">
              6 min
              <br />
              now
            </span>
          </div>

          <span className="text-[14px] font-semibold">Your ticket</span>

          <div className="flex flex-col gap-1 rounded-[18px] bg-graphite p-3.5 text-white">
            <span className="flex items-center gap-1.5 text-[12px]">
              <span className="h-[18px] w-[18px] rounded-full bg-lime" />
              City Clinic
            </span>
            <span className="text-[28px] font-semibold tracking-[-0.01em]">
              A-31
            </span>
            <span className="text-[11px] text-on-dark">
              4th in line · about 6 min
            </span>
          </div>

          <div className="flex gap-1.5">
            <span className="flex h-[38px] flex-grow items-center justify-center rounded-full bg-lime text-[13px] font-semibold">
              Join queue
            </span>
            <span className="flex h-[38px] flex-grow items-center justify-center rounded-full bg-lime text-[13px] font-semibold">
              Share
            </span>
          </div>

          <div className="mb-3 mt-auto flex h-[46px] items-center justify-between rounded-full bg-[#F4F4F4] py-0 pl-1 pr-3.5">
            <span className="flex h-[38px] items-center gap-1.5 rounded-full bg-graphite px-3 text-[12px] font-semibold text-white">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
              </svg>
              Home
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4A4F5A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 9V6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6z" />
            </svg>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4A4F5A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4A4F5A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
            </svg>
          </div>
        </div>
      </div>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/app-phone.png"
        alt=""
        className="pointer-events-none absolute left-0 top-0 h-[822px] w-[548px]"
      />
    </div>
  );
}

/** "Busy hours today" phone, centred on the lime watermark panel. */
export function BusyHoursPhone() {
  const bars = [22, 38, 60, 84, 100, 72, 46, 30];
  const tints = [
    "#C3C8F1",
    "#C3C8F1",
    "#8F98E3",
    "#3D4BC4",
    "#3D4BC4",
    "#8F98E3",
    "#C3C8F1",
    "#C3C8F1",
  ];
  return (
    <div className="absolute left-1/2 top-16 box-border h-[510px] w-[250px] -translate-x-1/2 rounded-[40px] border-2 border-bezel-edge bg-bezel p-[7px]">
      <div className="flex h-full w-full flex-col gap-2.5 rounded-[33px] bg-white px-3.5 pb-3.5 pt-10">
        <span className="text-center text-[14px] font-semibold">City Clinic</span>
        <span className="text-[11px] text-slate">Busy hours today</span>
        <div className="flex h-[190px] items-end gap-[5px]" aria-hidden="true">
          {bars.map((h, i) => (
            <span
              key={i}
              style={{ height: `${h}%`, background: tints[i] }}
              className="flex-grow rounded-[4px]"
            />
          ))}
        </div>
        <span className="flex justify-between text-[10px] text-slate">
          <span>9 am</span>
          <span>1 pm</span>
          <span>5 pm</span>
        </span>
        <span className="flex h-9 items-center justify-center rounded-full bg-lime text-[13px] font-semibold">
          Join now
        </span>
      </div>
    </div>
  );
}

/** The counter board: a ticket card between two dimmed queue rows. */
export function CounterBoard() {
  const Row = ({ label }: { label: string }) => (
    <div
      aria-hidden="true"
      className="flex w-[86%] items-center gap-3 rounded-[18px] bg-surface px-[18px] py-3.5 opacity-60"
    >
      <span className="h-8 w-8 rounded-full bg-indigo-200" />
      <span className="text-[14px] text-slate">{label}</span>
    </div>
  );

  return (
    <div className="flex h-[320px] flex-col items-center justify-center gap-3 overflow-hidden rounded-panel bg-mist px-8">
      <Row label="A-29 · Counter 1" />
      <div className="flex w-[92%] max-w-[440px] flex-col gap-3.5 rounded-card bg-white p-[22px]">
        <div className="flex items-start justify-between gap-4">
          <span className="flex flex-col gap-1">
            <span className="text-[13px] text-slate">Your ticket</span>
            <span className="text-[22px] font-semibold">A-31</span>
          </span>
          <span className="flex flex-col gap-1 text-right">
            <span className="text-[13px] text-slate">Estimated wait</span>
            <span className="text-[32px] font-semibold tracking-[-0.02em]">
              6 min
            </span>
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[13px] text-slate">City Clinic · Counter 2</span>
          <span className="flex h-9 items-center rounded-[10px] bg-graphite px-4 text-[13px] font-semibold text-white">
            Check in
          </span>
        </div>
      </div>
      <Row label="A-33 · Counter 3" />
    </div>
  );
}

/** Tilted "My tickets" phone on the indigo watermark panel. */
export function MyTicketsPhone() {
  const tickets = [
    { code: "A-31", place: "City Clinic", meta: "6 min", dot: "#CDF83C", bold: true },
    { code: "B-12", place: "Passport Office", meta: "25 min", dot: "#3D4BC4", bold: true },
    { code: "C-07", place: "State Bank", meta: "40 min", dot: "#8F98E3", bold: true },
    { code: "D-19", place: "Pharmacy", meta: "Done", dot: "#D4D4D4", bold: false },
  ];
  return (
    <div className="absolute left-1/2 top-20 -ml-[125px] box-border h-[520px] w-[250px] rotate-[-14deg] rounded-[44px] border-2 border-bezel-edge bg-bezel p-2">
      <div className="flex h-full w-full flex-col gap-2.5 rounded-[36px] bg-white px-3.5 pb-3.5 pt-11">
        <span className="text-[15px] font-semibold">My tickets</span>
        {tickets.map((t) => (
          <div
            key={t.code}
            className="flex items-center gap-2.5 rounded-[14px] bg-[#F4F4F4] p-2.5"
          >
            <span
              style={{ background: t.dot }}
              className="h-[30px] w-[30px] rounded-full"
            />
            <span className="flex flex-grow flex-col gap-px">
              <span className="text-[13px] font-semibold">{t.code}</span>
              <span className="text-[11px] text-slate">{t.place}</span>
            </span>
            <span
              className={
                t.bold ? "text-[13px] font-semibold" : "text-[13px] text-slate"
              }
            >
              {t.meta}
            </span>
          </div>
        ))}
        <div className="mt-auto flex h-[42px] items-center justify-between rounded-full bg-[#F4F4F4] py-0 pl-1 pr-3.5">
          <span className="flex h-[34px] items-center rounded-full bg-graphite px-3 text-[12px] font-semibold text-white">
            Tickets
          </span>
          <span className="h-3.5 w-3.5 rounded-[4px] border-2 border-slate" />
          <span className="h-3.5 w-3.5 rounded-full border-2 border-slate" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------- Showcase · Website view */

/** The wide admin dashboard mock that opens the Website view. */
export function DashboardMock() {
  return (
    <div className="box-border flex h-full w-[1180px] gap-4 py-6 pl-11 pr-0">
      <div className="flex min-w-0 flex-grow flex-col gap-4">
        <div className="flex h-12 items-center justify-between">
          <span className="pl-2 text-[18px] font-semibold">Queues</span>
          <div className="flex h-12 items-center gap-2.5 rounded-full bg-white px-1.5">
            <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-surface">
              <BellIcon size={15} stroke="#0B0D12" />
            </span>
            <span className="flex h-[34px] items-center gap-1.5 rounded-full bg-surface py-0 pl-1.5 pr-3 text-[13px] font-medium">
              <span className="h-[22px] w-[22px] rounded-full bg-indigo" />
              City Clinic
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4A4F5A" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </span>
            <span className="flex flex-col gap-px px-2.5">
              <span className="text-[11px] text-slate">Waiting now</span>
              <span className="text-[15px] font-semibold">14</span>
            </span>
            <span className="flex h-[34px] items-center rounded-full bg-graphite px-3.5 text-[13px] font-semibold text-white">
              Counter 2
            </span>
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-4">
          <div className="box-border flex h-[300px] flex-col gap-3.5 rounded-card bg-white px-5 py-[18px]">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-semibold">Queue length today</span>
              <span className="flex gap-1 text-[12px] text-slate">
                <span className="rounded-full bg-graphite px-2.5 py-1 text-white">
                  Day
                </span>
                <span className="px-2.5 py-1">Week</span>
                <span className="px-2.5 py-1">Month</span>
              </span>
            </div>
            <div
              className="relative flex flex-grow items-end gap-1.5 border-b border-[#ECECEC]"
              aria-hidden="true"
            >
              {BAR_VALUES.map((v, i) => (
                <span
                  key={i}
                  style={{ height: `${v}%`, background: barColor(v, i) }}
                  className="flex-grow rounded-t-[4px]"
                />
              ))}
            </div>
            <span className="flex justify-between text-[11px] text-slate">
              <span>8 am</span>
              <span>11 am</span>
              <span>2 pm</span>
              <span>5 pm</span>
              <span>8 pm</span>
            </span>
          </div>

          <div className="box-border flex h-[300px] flex-col gap-2.5 rounded-card bg-white p-[18px]">
            <span className="text-[14px] font-semibold">Call next</span>
            <div className="flex items-center justify-between rounded-[14px] bg-[#F4F4F4] px-3.5 py-3">
              <span className="flex flex-col gap-0.5">
                <span className="text-[11px] text-slate">Counter</span>
                <span className="text-[14px] font-semibold">Counter 2</span>
              </span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4A4F5A" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </div>
            <div className="flex items-center justify-between rounded-[14px] bg-[#F4F4F4] px-3.5 py-3">
              <span className="flex flex-col gap-0.5">
                <span className="text-[11px] text-slate">Next ticket</span>
                <span className="text-[14px] font-semibold">A-28</span>
              </span>
              <span className="text-[12px] text-slate">Walk-in · waited 2 min</span>
            </div>
            <span className="flex items-center gap-2 rounded-xl bg-indigo-100 px-3 py-[9px] text-[12px] text-[#1E2A8A]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1E2A8A" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 11v5M12 8h.01" />
              </svg>
              Customers get a text the moment you call them.
            </span>
            <span className="mt-auto flex h-[42px] items-center justify-center rounded-full bg-lime text-[14px] font-semibold">
              Call A-28
            </span>
          </div>
        </div>

        <div className="grid flex-grow grid-cols-[minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,1.4fr)_minmax(0,1.2fr)] grid-rows-2 gap-3">
          {[
            ["Waiting", "14 people"],
            ["Average wait", "6 min"],
            ["No-shows", "3"],
            ["Counters open", "3 of 4"],
          ].map(([label, value], i) => (
            <div
              key={label}
              style={{
                gridColumn: i % 2 === 0 ? 1 : 2,
                gridRow: i < 2 ? 1 : 2,
              }}
              className="flex flex-col gap-1 rounded-2xl bg-white px-3.5 py-3"
            >
              <span className="text-[12px] text-slate">{label}</span>
              <span className="text-[16px] font-semibold">{value}</span>
            </div>
          ))}

          <div className="col-start-3 row-span-2 row-start-1 flex overflow-hidden rounded-2xl bg-white">
            <div className="flex min-w-0 flex-grow flex-col gap-1.5 px-4 py-3.5">
              <span className="text-[13px] font-semibold leading-[1.3]">
                Tip: open a second counter when the wait passes 10 minutes.
              </span>
              <span className="text-[12px] text-slate">Today</span>
              <span className="mt-auto flex gap-1.5" aria-hidden="true">
                <span className="h-[26px] w-[26px] rounded-full bg-[#ECECEC]" />
                <span className="h-[26px] w-[26px] rounded-full bg-[#ECECEC]" />
              </span>
            </div>
            <div className="mark-lime w-[42%] shrink-0" />
          </div>

          <div className="col-start-4 row-span-2 row-start-1 flex flex-col items-center gap-1 overflow-hidden rounded-2xl bg-white pt-3.5">
            <span className="text-[13px] font-semibold">Served today, live</span>
            <span className="text-[12px] text-slate">132 customers</span>
            <span className="mt-auto box-border flex h-12 w-24 items-end justify-center rounded-t-[96px] bg-lime pb-2">
              <svg width="18" height="18" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                <circle cx="18" cy="18" r="12.5" stroke="#0B0D12" strokeWidth="4" />
                <path d="M26.5 26.5L34 34" stroke="#0B0D12" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The laptop "control room" screen on the indigo panel. */
export function ControlRoomMock() {
  return (
    <>
      <div className="absolute left-[14%] top-[-30px] box-border flex h-[400px] w-full gap-3.5 overflow-hidden rounded-[26px] border-[14px] border-[#111214] bg-[#F4F4F4] p-6">
        <div className="flex min-w-0 flex-grow flex-col gap-3">
          <div
            className="box-border flex h-[180px] items-end gap-[5px] rounded-[18px] bg-white p-3.5"
            aria-hidden="true"
          >
            {BAR_VALUES.map((v, i) => (
              <span
                key={i}
                style={{ height: `${v}%`, background: barColor(v, i) }}
                className="flex-grow rounded-t-[3px]"
              />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="flex flex-col gap-[3px] rounded-[14px] bg-white p-3">
              <span className="text-[11px] text-slate">Waiting</span>
              <span className="text-[15px] font-semibold">14 people</span>
            </div>
            <div className="flex flex-col gap-[3px] rounded-[14px] bg-white p-3">
              <span className="text-[11px] text-slate">Average wait</span>
              <span className="text-[15px] font-semibold">6 min</span>
            </div>
            <div className="flex flex-col gap-[3px] rounded-[14px] bg-graphite p-3 text-white">
              <span className="text-[11px] text-on-dark">Now serving</span>
              <span className="text-[15px] font-semibold">A-27</span>
            </div>
          </div>
        </div>
      </div>
      <span
        aria-hidden="true"
        className="absolute left-[calc(14%+36%)] top-[370px] h-[110px] w-[110px] bg-[#CFCFCF]"
      />
      <span
        aria-hidden="true"
        className="absolute left-[calc(14%+36%-70px)] top-[476px] h-4 w-[250px] rounded-lg bg-[#BDBDBD]"
      />
    </>
  );
}

/** The ticket-history tablet. */
export function TicketHistoryMock() {
  return (
    <div className="absolute inset-x-[7%] -right-[10%] -bottom-[10px] top-10 box-border flex flex-col gap-3 overflow-hidden rounded-t-[18px] border-[10px] border-b-0 border-[#111214] bg-[#F4F4F4] p-[18px]">
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-0 h-2.5 w-[60px] -translate-x-1/2 rounded-b-md bg-[#111214]"
      />
      <div className="flex items-center justify-between">
        <span className="text-[15px] font-semibold">Ticket history</span>
        <span className="rounded-full bg-white px-2.5 py-1 text-[11px]">
          City Clinic
        </span>
      </div>
      <div className="flex flex-col rounded-[14px] bg-white text-[11px]">
        <div className="grid grid-cols-5 gap-2 border-b border-[#ECECEC] px-3 py-[9px] text-slate">
          <span>Time</span>
          <span>Ticket</span>
          <span>Status</span>
          <span>Counter</span>
          <span>Wait</span>
        </div>
        {HISTORY.map(([time, ticket, status, counter, wait]) => {
          const tone = statusTone(status);
          return (
            <div
              key={ticket}
              className="grid grid-cols-5 items-center gap-2 border-b border-[#F4F4F4] px-3 py-[7px]"
            >
              <span className="text-slate">{time}</span>
              <span className="font-semibold">{ticket}</span>
              <span>
                <span
                  style={{ background: tone.bg, color: tone.ink }}
                  className="rounded-full px-2 py-0.5"
                >
                  {status}
                </span>
              </span>
              <span className="text-slate">{counter}</span>
              <span className="text-slate">{wait}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The small dark "wait time this week" card beside the tablet. */
export function WaitTrendCard() {
  return (
    <div className="box-border flex h-[180px] flex-[0_0_200px] flex-col gap-2 rounded-[20px] bg-ink p-3.5 text-white">
      <div className="flex items-center justify-between">
        <span className="text-[12px]">Wait time this week</span>
        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-ink">
          Week
        </span>
      </div>
      <svg
        viewBox="0 0 172 86"
        aria-hidden="true"
        preserveAspectRatio="none"
        className="w-full flex-grow"
      >
        <path
          d="M0 60 C20 56 30 48 48 50 C66 52 76 34 96 38 C116 42 126 24 146 28 C158 30 166 22 172 20 L172 86 L0 86 Z"
          fill="#CDF83C"
          opacity="0.85"
        />
        <path
          d="M0 40 L24 30 L48 44 L72 22 L96 26 L120 18 L146 30 L172 14"
          fill="none"
          stroke="#7F8BEA"
          strokeWidth="2"
        />
      </svg>
      <span className="flex gap-3 text-[10px] text-on-dark">
        <span className="flex items-center gap-1">
          <span className="h-[7px] w-[7px] rounded-full bg-lime" />
          Average
        </span>
        <span className="flex items-center gap-1">
          <span className="h-[7px] w-[7px] rounded-full bg-[#7F8BEA]" />
          Peak
        </span>
      </span>
    </div>
  );
}
