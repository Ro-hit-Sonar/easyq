"use client"

import { useEffect, useState } from "react"
import { qrDataUrl } from "@/lib/poster"

/** A QR image (data URL) for `url`, or null while it renders. */
export function useQr(url: string | null, width = 480): string | null {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (!url) return
    let alive = true
    void qrDataUrl(url, width).then((s) => alive && setSrc(s))
    return () => {
      alive = false
    }
  }, [url, width])
  return src
}

/** The site origin, available after mount (links shown to staff and printed on posters). */
export function useOrigin(): string {
  const [origin, setOrigin] = useState("")
  useEffect(() => setOrigin(window.location.origin), [])
  return origin
}
