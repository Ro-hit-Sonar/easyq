import QRCode from "qrcode"

const INK = "#0B0D12"
const LIME = "#CDF83C"

/** A data URL for a QR code of `url`. */
export function qrDataUrl(url: string, width = 600): Promise<string> {
  return QRCode.toDataURL(url, { width, margin: 1, color: { dark: INK, light: "#FFFFFF" } })
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

/** Splits text into lines that fit `maxWidth` with the context's current font. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let line = ""
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

/** Draws the easyQ magnifier mark with a lime or ink dot. */
function mark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, stroke: string) {
  const s = size / 40
  ctx.save()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 3.6 * s
  ctx.lineCap = "round"
  ctx.beginPath()
  ctx.arc(x + 18 * s, y + 18 * s, 12.5 * s, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x + 26.5 * s, y + 26.5 * s)
  ctx.lineTo(x + 34 * s, y + 34 * s)
  ctx.stroke()
  ctx.restore()
}

/**
 * The A4 wall poster from the Printables frame as a 1240×1754 PNG (150 dpi):
 * lime page, "Skip the line at {business}", the join QR and the link.
 */
export async function renderPoster(businessName: string, joinUrl: string): Promise<string> {
  const W = 1240
  const H = 1754
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")!
  const font = getComputedStyle(document.body).fontFamily || "Helvetica, Arial, sans-serif"

  ctx.fillStyle = LIME
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = INK
  ctx.textAlign = "center"
  ctx.textBaseline = "alphabetic"

  // Logo
  ctx.font = `600 64px ${font}`
  const word = "easyQ"
  const wordWidth = ctx.measureText(word).width
  const markSize = 72
  const logoX = (W - (markSize + 18 + wordWidth)) / 2
  mark(ctx, logoX, 120, markSize, INK)
  ctx.textAlign = "left"
  ctx.fillText(word, logoX + markSize + 18, 178)
  ctx.textAlign = "center"

  // Headline
  ctx.font = `600 112px ${font}`
  const lines = wrap(ctx, `Skip the line at ${businessName}`, W - 200)
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 380 + i * 118))
  const afterHeadline = 380 + (lines.length - 1) * 118

  // QR on a white card
  const qrSize = 720
  const qrTop = afterHeadline + 90
  ctx.fillStyle = "#FFFFFF"
  roundRect(ctx, (W - qrSize - 72) / 2, qrTop, qrSize + 72, qrSize + 72, 44)
  ctx.drawImage(await loadImage(await qrDataUrl(joinUrl, qrSize)), (W - qrSize) / 2, qrTop + 36, qrSize, qrSize)

  ctx.fillStyle = INK
  ctx.font = `600 60px ${font}`
  ctx.fillText("Scan to join the queue", W / 2, qrTop + qrSize + 72 + 110)
  ctx.font = `500 40px ${font}`
  ctx.fillText(`No app needed · ${joinUrl.replace(/^https?:\/\//, "")}`, W / 2, H - 110)

  return canvas.toDataURL("image/png")
}

/** Saves a data URL as a file. */
export function saveDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement("a")
  link.download = filename
  link.href = dataUrl
  link.click()
}

export const posterFileName = (slug: string) => `easyq-poster-${slug}.png`
