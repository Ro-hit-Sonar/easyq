import { cn } from "@/lib/utils"
import { Eyebrow, Kbd, NextStopButton, s, Shot, StopHeader, StopSection } from "./parts"

const DECISIONS = [
  { title: "Nobody installs an app for a 20-minute wait.", body: "Scan, type a name, done. The ticket is a web page; adding it to the home screen is optional." },
  { title: "People step away and miss their turn.", body: "A push at 2nd in line and another when called, backed by an in-page chime, vibration and a flashing tab title." },
  { title: "On iPhone, push only works from a home-screen app.", body: "Safari users get a three-step “Add to Home Screen” guide instead of a permission prompt that can’t work." },
  { title: "A waiting room is a public space.", body: "The TV shows numbers, never names. “Share” sends the join link, never the private ticket link." },
  { title: "Missing your turn shouldn’t mean starting over.", body: "Rejoin once at the back and the old link redirects. Running late? Move back three places, once." },
]

const KEYS = [
  ["Space", "next"],
  ["A", "again"],
  ["N", "no-show"],
  ["T", "transfer"],
  ["P", "pause"],
  ["/", "search"],
]

export function StopDesign({ cls, onNext }: { cls: string; onNext: () => void }) {
  return (
    <StopSection index={1} cls={cls} alt>
      <StopHeader
        n="02"
        eyebrow="Stop 02 · Design & user experience"
        title="Every screen answers one question: what do I do now?"
        lead="People in a waiting room are busy, distracted or out in the corridor. Each decision below starts from a usability problem."
      />

      <div className="grid grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] items-start gap-12 max-[960px]:grid-cols-1">
        <ol className={cn(s.rv, "m-0 flex list-none flex-col p-0")}>
          {DECISIONS.map((d, i) => (
            <li key={d.title} className={cn("grid grid-cols-[40px_minmax(0,1fr)] gap-3 border-b border-[#1E222B]", i === 0 ? "pb-[22px]" : "py-[22px]")}>
              <span className={cn(s.mono, s.lime, "pt-[3px] text-[14px]")}>0{i + 1}</span>
              <span className="flex flex-col gap-1.5">
                <span className="text-[18px] font-semibold">{d.title}</span>
                <span className="text-[16px] leading-[1.6] text-on-dark">{d.body}</span>
              </span>
            </li>
          ))}
          <li className="grid grid-cols-[40px_minmax(0,1fr)] gap-3 pt-[22px]">
            <span className={cn(s.mono, s.lime, "pt-[3px] text-[14px]")}>06</span>
            <span className="flex flex-col gap-2.5">
              <span className="text-[18px] font-semibold">Staff serve all day, so mouse travel adds up.</span>
              <span className="text-[16px] leading-[1.6] text-on-dark">The counter screen runs from the keyboard:</span>
              <span className="flex flex-wrap gap-2 text-[14px] text-on-dark">
                {KEYS.map(([k, label]) => (
                  <span key={k} className="flex items-center gap-1.5">
                    <Kbd>{k}</Kbd>
                    {label}
                  </span>
                ))}
              </span>
            </span>
          </li>
        </ol>

        <figure className={cn(s.rv, "m-0 flex flex-col gap-3")} style={{ animationDelay: ".08s" }}>
          <div className="grid grid-cols-2 gap-3.5">
            <Shot
              src="venue-phone.png"
              width={390}
              height={844}
              alt="Venue page on a phone: City Clinic, 8 people in the queue, a typical wait of 41 minutes, and a choice of three services"
            />
            <Shot
              src="join-phone.png"
              width={390}
              height={844}
              alt="Join form on a phone: one name field and a note saying you’ll be 5th in line, about 41 minutes from now"
            />
          </div>
          <figcaption className="text-[14px] leading-[1.5] text-[#8A8F9B]">
            Venue and join screens from production, captured by the Playwright screenshot run. One field to join, and the wait is stated
            before you commit.
          </figcaption>
        </figure>
      </div>

      <figure className={cn(s.rv, "m-0 grid grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)] items-center gap-8 max-[960px]:grid-cols-1")}>
        <figcaption className="flex flex-col gap-2.5">
          <Eyebrow>Evidence for decision 04</Eyebrow>
          <span className="text-[22px] font-semibold leading-[1.35]">The waiting-room TV: numbers only, a join QR, and a per-business key.</span>
          <span className="text-[15px] leading-[1.6] text-[#8A8F9B]">TV display for the City Clinic demo, from production.</span>
        </figcaption>
        <Shot
          src="tv-display.png"
          width={1440}
          height={900}
          alt="TV display: an Up next list of ticket numbers with service names, a Now serving panel and a QR code to join"
        />
      </figure>

      <NextStopButton onClick={onNext}>Next stop: how the frontend keeps those screens honest</NextStopButton>
    </StopSection>
  )
}
