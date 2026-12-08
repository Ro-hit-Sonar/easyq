/**
 * The ticket token this browser holds for each queue, so scanning the
 * poster again takes the customer back to their ticket. Storage can be
 * blocked (private mode); then the ticket lives only in the URL.
 */
const key = (queueSlug: string) => `easyq-ticket-${queueSlug}`

export function readTicketToken(queueSlug: string): string | null {
  try {
    return localStorage.getItem(key(queueSlug))
  } catch {
    return null
  }
}

export function rememberTicket(queueSlug: string, token: string): void {
  try {
    localStorage.setItem(key(queueSlug), token)
  } catch {
    // Storage blocked: nothing to do.
  }
}

/** Forgets the ticket, but only if it is still the one stored for that queue. */
export function forgetTicket(queueSlug: string, token: string): void {
  try {
    if (localStorage.getItem(key(queueSlug)) === token) localStorage.removeItem(key(queueSlug))
  } catch {
    // Storage blocked: nothing to do.
  }
}
