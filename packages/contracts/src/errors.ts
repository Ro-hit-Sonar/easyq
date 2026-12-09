import { z } from "zod"

/** Every error code either backend may return. */
export const ErrorCode = z.enum([
  "VALIDATION",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "QUEUE_CLOSED",
  "QUEUE_FULL",
  "RATE_LIMITED",
  "DEMO_LOCKED",
  "NOT_IMPLEMENTED",
  "INTERNAL",
])
export type ErrorCode = z.infer<typeof ErrorCode>

/** The single error shape: `{ error: { code, message } }`. */
export const ErrorResponse = z.object({
  error: z.object({
    code: ErrorCode,
    message: z.string(),
  }),
})
export type ErrorResponse = z.infer<typeof ErrorResponse>

/** HTTP status for each error code, shared so Next.js and NestJS agree. */
export const errorStatus: Record<ErrorCode, number> = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  QUEUE_CLOSED: 409,
  QUEUE_FULL: 409,
  RATE_LIMITED: 429,
  /** The shared demo refuses destructive or outward actions; everything else resets nightly. */
  DEMO_LOCKED: 403,
  NOT_IMPLEMENTED: 501,
  INTERNAL: 500,
}
