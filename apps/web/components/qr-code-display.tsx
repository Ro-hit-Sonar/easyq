"use client"

import { useEffect, useRef } from "react"
import QRCode from "qrcode"
import { Button } from "@/components/ui/button"
import { Download, ExternalLink } from "lucide-react"

interface QRCodeDisplayProps {
  /** The queue's public slug, used in the join link. */
  slug: string
}

export function QRCodeDisplay({ slug }: QRCodeDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const queueUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/queue/${slug}`

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, queueUrl, {
        width: 200,
        margin: 2,
        color: {
          dark: "#0B0D12",
          light: "#ffffff",
        },
      })
    }
  }, [queueUrl])

  const downloadQR = () => {
    if (canvasRef.current) {
      const link = document.createElement("a")
      link.download = `queue-${slug}-qr.png`
      link.href = canvasRef.current.toDataURL()
      link.click()
    }
  }

  const openQueue = () => {
    window.open(queueUrl, "_blank")
  }

  return (
    <div className="rounded-card bg-white p-5">
      <p className="text-caption text-slate">Join from your phone</p>
      <canvas
        ref={canvasRef}
        className="mx-auto mt-4 rounded-field border border-mist"
      />
      <p className="mt-4 break-all text-caption text-slate">{queueUrl}</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Button
          variant="tertiary"
          size="sm36"
          onClick={downloadQR}
          className="flex-1"
        >
          <Download className="h-4 w-4" />
          Download
        </Button>
        <Button
          variant="tertiary"
          size="sm36"
          onClick={openQueue}
          className="flex-1"
        >
          <ExternalLink className="h-4 w-4" />
          Open queue
        </Button>
      </div>
    </div>
  )
}
