import { type ErrorCode, errorStatus } from "@easyq/contracts"

/** A known, user-facing failure. Both backends turn it into `{ error: { code, message } }`. */
export class AppError extends Error {
  readonly code: ErrorCode
  constructor(code: ErrorCode, message: string) {
    super(message)
    this.name = "AppError"
    this.code = code
  }
  get status(): number {
    return errorStatus[this.code]
  }
}

export const isAppError = (e: unknown): e is AppError => e instanceof AppError

export const notFound = (what: string) => new AppError("NOT_FOUND", `${what} not found`)
export const conflict = (message: string) => new AppError("CONFLICT", message)
export const forbidden = (message = "You don't have access to this") => new AppError("FORBIDDEN", message)
export const validation = (message: string) => new AppError("VALIDATION", message)
