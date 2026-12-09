import { appIcon } from "@/lib/app-icon"

export const contentType = "image/png"

/** The manifest's home-screen icons (/icon/192, /icon/512); the favicon stays app/icon.svg. */
export function generateImageMetadata() {
  return [192, 512].map((size) => ({ id: String(size), size: { width: size, height: size }, contentType }))
}

export default async function Icon({ id }: { id: Promise<string> | string }) {
  return appIcon(Number(await id))
}
