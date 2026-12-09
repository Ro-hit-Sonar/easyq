/**
 * Short chimes with Web Audio, no sound file. Browsers only play sound after the person has
 * tapped the page, so pages call `unlockAudio()` from their first tap; until then the chime
 * silently does nothing.
 */

let shared: AudioContext | null = null

function context(): AudioContext | null {
  if (shared) return shared
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  shared = new Ctx()
  return shared
}

/** Call from a tap or key press so later chimes are allowed to play. */
export function unlockAudio(): void {
  try {
    const ctx = context()
    if (ctx && ctx.state === "suspended") void ctx.resume()
  } catch {
    // No audio device.
  }
}

/** A two-note chime; `times` repeats it (the "your turn" alert plays it three times). */
export function playChime(times = 1): void {
  try {
    const ctx = context()
    if (!ctx) return
    if (ctx.state === "suspended") void ctx.resume()
    const notes = [880, 1318.5]
    for (let r = 0; r < times; r++) {
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        const start = ctx.currentTime + r * 0.7 + i * 0.16
        osc.type = "sine"
        osc.frequency.value = freq
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45)
        osc.connect(gain).connect(ctx.destination)
        osc.start(start)
        osc.stop(start + 0.5)
      })
    }
  } catch {
    // Autoplay blocked or no audio device.
  }
}
