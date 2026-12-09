import type { ChildProcess } from "node:child_process"
import { remoteApi } from "./env"
import { resetDatabase, startServer } from "./serve"

/** Vitest: starts a local server on a fresh database, unless API_URL points at a running backend. */
export default async function setup() {
  if (remoteApi) return
  await resetDatabase()
  const server: ChildProcess = await startServer()
  return () => {
    server.kill("SIGTERM")
  }
}
