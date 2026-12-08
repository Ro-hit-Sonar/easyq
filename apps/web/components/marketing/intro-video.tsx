"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/** The space in the filename has to be encoded for the URL to resolve. */
const VIDEO_SRC = "/easyq-video/easyQ%20promo.mp4";
const POSTER_SRC = "/easyq-video/poster.jpg";

const PLAY_EVENT = "easyq:play-intro";

/**
 * Chapter marks, read off the actual footage rather than invented — the
 * labels are the design's own Intro pills, which happen to line up with
 * what the film shows.
 */
export const CHAPTERS = [
  { label: "Overview", time: 0, blurb: "The problem, in ten seconds" },
  { label: "Join", time: 10, blurb: "Scan the QR, join from your phone" },
  { label: "Notify", time: 14, blurb: "Wait anywhere, get a text" },
  { label: "Serve", time: 18, blurb: "Staff call next with one tap" },
] as const;

/** 0:45 */
const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

/**
 * Asks the film to scroll into view and play with sound. Used by the pitch
 * above the panel and by the Showcase's play button, so there is only ever
 * one video element on the page.
 */
export function playIntroVideo(time?: number) {
  window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: { time } }));
}

const IconButton = ({
  label,
  onClick,
  children,
  className,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className={cn(
      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime",
      className
    )}
  >
    {children}
  </button>
);

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function IntroVideo() {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Set once the viewer deliberately pauses, so scrolling back doesn't fight them. */
  const userPaused = useRef(false);

  const [armed, setArmed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(1);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(45);
  const [buffered, setBuffered] = useState(0);
  const [ended, setEnded] = useState(false);
  const [heardSound, setHeardSound] = useState(false);
  const [controlsShown, setControlsShown] = useState(true);
  const [scrubbing, setScrubbing] = useState(false);

  /* ----------------------------------------------- lazy arm on approach */
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setArmed(true);
        } else {
          videoRef.current?.pause();
        }
      },
      { rootMargin: "200px 0px", threshold: 0.25 }
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  /**
   * `preload="none"` means setting `src` alone leaves the element idle — it
   * needs an explicit load() before play() will fetch anything.
   */
  useEffect(() => {
    const video = videoRef.current;
    if (!armed || !video) return;

    video.load();
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (!reduced && !userPaused.current) video.play().catch(() => {});
  }, [armed]);

  /* ----------------------------------------------------- transport ---- */
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    setArmed(true);
    if (video.paused || video.ended) {
      userPaused.current = false;
      if (video.ended) video.currentTime = 0;
      video.play().catch(() => {});
    } else {
      userPaused.current = true;
      video.pause();
    }
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    const target = Math.min(Math.max(seconds, 0), video.duration || 45);
    video.currentTime = target;
    setCurrent(target);
    setEnded(false);
  }, []);

  const toggleMuted = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const next = !video.muted;
    video.muted = next;
    setMuted(next);
    if (!next) {
      setHeardSound(true);
      if (video.volume === 0) {
        video.volume = 1;
        setVolume(1);
      }
      userPaused.current = false;
      video.play().catch(() => {});
    }
  }, []);

  const changeVolume = useCallback((value: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = value;
    setVolume(value);
    if (value > 0 && video.muted) {
      video.muted = false;
      setMuted(false);
      setHeardSound(true);
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    const section = sectionRef.current;
    if (!section) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      section.requestFullscreen?.().catch(() => {});
    }
  }, []);

  /* ------------------------------------- play requests from elsewhere -- */
  useEffect(() => {
    const onRequest = (event: Event) => {
      const time = (event as CustomEvent<{ time?: number }>).detail?.time;
      setArmed(true);
      sectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      const video = videoRef.current;
      if (!video) return;
      if (typeof time === "number") video.currentTime = time;
      video.muted = false;
      setMuted(false);
      setHeardSound(true);
      setEnded(false);
      userPaused.current = false;
      video.play().catch(() => {});
    };

    window.addEventListener(PLAY_EVENT, onRequest);
    return () => window.removeEventListener(PLAY_EVENT, onRequest);
  }, []);

  /* -------------------------------------------- auto-hiding control bar */
  const revealControls = useCallback(() => {
    setControlsShown(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsShown(false), 2500);
  }, []);

  useEffect(() => {
    // The bar stays put whenever there is nothing playing to get in the way of.
    if (!playing || scrubbing) {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setControlsShown(true);
      return;
    }
    revealControls();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [playing, scrubbing, revealControls]);

  /* ------------------------------------------------------- keyboard --- */
  const onKeyDown = (event: React.KeyboardEvent) => {
    const target = event.target as HTMLElement;
    // Let buttons and sliders handle their own keys.
    if (target !== event.currentTarget) return;

    const video = videoRef.current;
    switch (event.key) {
      case " ":
      case "k":
        event.preventDefault();
        togglePlay();
        break;
      case "ArrowRight":
        event.preventDefault();
        seekTo((video?.currentTime ?? 0) + 5);
        break;
      case "ArrowLeft":
        event.preventDefault();
        seekTo((video?.currentTime ?? 0) - 5);
        break;
      case "m":
        event.preventDefault();
        toggleMuted();
        break;
      case "f":
        event.preventDefault();
        toggleFullscreen();
        break;
      default:
        return;
    }
    revealControls();
  };

  const played = duration ? (current / duration) * 100 : 0;
  const bufferedPct = duration ? (buffered / duration) * 100 : 0;
  const activeChapter = CHAPTERS.reduce(
    (acc, chapter, i) => (current + 0.25 >= chapter.time ? i : acc),
    0
  );

  return (
    <div className="shell px-5 sm:px-11">
      {/* ------------------------------------------------ chapter index */}
      <div
        role="group"
        aria-label="Film chapters"
        className="mb-4 flex flex-wrap items-center gap-1.5"
      >
        {CHAPTERS.map((chapter, i) => {
          const active = playing && activeChapter === i;
          return (
            <button
              key={chapter.label}
              type="button"
              onClick={() => playIntroVideo(chapter.time)}
              aria-label={`Play from ${chapter.label}, ${formatTime(chapter.time)} — ${chapter.blurb}`}
              className={cn(
                "flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[15px] transition-colors",
                active
                  ? "bg-lime font-medium text-ink"
                  : "bg-mist font-normal text-slate-2 hover:bg-mist/70 hover:text-ink"
              )}
            >
              {chapter.label}
              <span
                className={cn(
                  "text-[13px] tabular-nums",
                  active ? "text-ink/60" : "text-slate"
                )}
              >
                {formatTime(chapter.time)}
              </span>
            </button>
          );
        })}
      </div>

      {/* -------------------------------------------------- the film --- */}
      <section
        ref={sectionRef}
        id="intro-video"
        aria-label="easyQ intro film"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerMove={revealControls}
        onFocus={revealControls}
        className="group relative w-full overflow-hidden rounded-panel bg-lime focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
        style={{ aspectRatio: "16 / 9" }}
      >
        <video
          ref={videoRef}
          src={armed ? VIDEO_SRC : undefined}
          poster={POSTER_SRC}
          muted
          playsInline
          preload="none"
          onClick={togglePlay}
          onPlay={() => {
            setPlaying(true);
            setEnded(false);
          }}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setEnded(true);
            setControlsShown(true);
          }}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 45)}
          onTimeUpdate={(e) => {
            const video = e.currentTarget;
            if (!scrubbing) setCurrent(video.currentTime);
            if (video.buffered.length) {
              setBuffered(video.buffered.end(video.buffered.length - 1));
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer object-cover"
        />

        {/* Centre affordance: play when stopped, "sound on" while silent */}
        {!playing && !ended && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Play the film"
            className="absolute inset-0 flex items-center justify-center"
          >
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-ink shadow-xl transition-transform hover:scale-105">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="#CDF83C" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </button>
        )}

        {playing && muted && !heardSound && (
          <button
            type="button"
            onClick={toggleMuted}
            className="absolute left-1/2 top-6 flex h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-semibold text-lime shadow-lg transition-transform hover:scale-[1.03]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
              <path d="M11 5 6 9H2v6h4l5 4V5z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M19 5a9 9 0 0 1 0 14" />
            </svg>
            Watch with sound
          </button>
        )}

        {/* ------------------------------------------------- end card -- */}
        {ended && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-ink/80 px-6 text-center backdrop-blur-sm">
            <p className="text-[clamp(22px,2.4vw,32px)] font-medium text-white">
              That&rsquo;s easyQ. Your turn, on time.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/dashboard"
                className="flex h-12 items-center rounded-full bg-lime px-6 text-[15px] font-semibold text-ink"
              >
                Create your queue
              </Link>
              <button
                type="button"
                onClick={() => {
                  seekTo(0);
                  togglePlay();
                }}
                className="flex h-12 items-center gap-2 rounded-full border border-white/30 px-5 text-[15px] font-semibold text-white hover:bg-white/10"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
                  <path d="M3 12a9 9 0 1 0 3-6.7" />
                  <path d="M3 4v5h5" />
                </svg>
                Watch again
              </button>
            </div>
          </div>
        )}

        {/* ---------------------------------------------- control bar -- */}
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/70 to-transparent px-4 pb-3 pt-14 transition-opacity duration-200",
            controlsShown || !playing
              ? "opacity-100"
              : "pointer-events-none opacity-0"
          )}
        >
          <input
            type="range"
            min={0}
            max={duration || 45}
            step={0.1}
            value={current}
            onChange={(e) => seekTo(Number(e.target.value))}
            onPointerDown={() => setScrubbing(true)}
            onPointerUp={() => setScrubbing(false)}
            aria-label="Seek"
            aria-valuetext={`${formatTime(current)} of ${formatTime(duration)}`}
            style={
              {
                "--played": `${played}%`,
                "--buffered": `${Math.max(bufferedPct, played)}%`,
              } as React.CSSProperties
            }
            className="vp-range h-1.5 w-full"
          />

          <div className="mt-2 flex items-center gap-2">
            <IconButton
              label={playing ? "Pause" : "Play"}
              onClick={togglePlay}
              className="bg-white/10"
            >
              {playing ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </IconButton>

            <span className="select-none text-[13px] tabular-nums text-white/80">
              {formatTime(current)} / {formatTime(duration)}
            </span>

            <div className="ml-auto flex items-center gap-1">
              <IconButton
                label={muted ? "Unmute" : "Mute"}
                onClick={toggleMuted}
              >
                {muted || volume === 0 ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
                    <path d="M11 5 6 9H2v6h4l5 4V5z" />
                    <path d="M23 9l-6 6" />
                    <path d="M17 9l6 6" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
                    <path d="M11 5 6 9H2v6h4l5 4V5z" />
                    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                    <path d="M19 5a9 9 0 0 1 0 14" />
                  </svg>
                )}
              </IconButton>

              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => changeVolume(Number(e.target.value))}
                aria-label="Volume"
                aria-valuetext={`${Math.round((muted ? 0 : volume) * 100)} percent`}
                style={
                  {
                    "--played": `${(muted ? 0 : volume) * 100}%`,
                    "--buffered": `${(muted ? 0 : volume) * 100}%`,
                  } as React.CSSProperties
                }
                className="vp-range hidden h-1.5 w-20 sm:block"
              />

              <IconButton label="Fullscreen" onClick={toggleFullscreen}>
                <svg width="16" height="16" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
                  <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                  <path d="M16 3h3a2 2 0 0 1 2 2v3" />
                  <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                  <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
                </svg>
              </IconButton>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
