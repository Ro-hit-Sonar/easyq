import type { ContactBody } from "@easyq/contracts"
import type { z } from "zod"
import type { ServiceDeps } from "./deps"

export class ContactService {
  constructor(private readonly deps: ServiceDeps) {}

  /** Stores a "Book a demo" request. The team reads them from the database. */
  async submit(input: z.output<typeof ContactBody>): Promise<void> {
    const record = { ...input, email: input.email.toLowerCase(), id: this.deps.ids.id(), createdAt: this.deps.clock.now() }
    await this.deps.repos.contacts.create(record)
    this.deps.logger.info("contact.received", { contactId: record.id, kind: input.kind, locations: input.locations })
  }
}
