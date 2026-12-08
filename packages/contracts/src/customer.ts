import { z } from "zod"
import { BusinessKind, Id, PublicQueue, PublicTicket, PublicVenue } from "./common"

const PersonName = z.string().trim().min(1, "Name is required").max(60)

export const SlugParams = z.object({ slug: z.string().min(1) })
export const QueueIdParams = z.object({ id: Id })
export const TokenParams = z.object({ token: z.string().min(1) })

export const GetPublicQueueResponse = z.object({ queue: PublicQueue })
export const GetVenueResponse = z.object({ venue: PublicVenue })

export const JoinQueueBody = z.object({ name: PersonName })
export const TicketResponse = z.object({ ticket: PublicTicket })

export const PushSubscriptionBody = z.object({
  endpoint: z.string().url(),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
})

export const FeedbackBody = z.object({
  rating: z.number().int().min(1).max(5),
  tags: z.array(z.string().max(40)).max(10).default([]),
  comment: z.string().trim().max(500).optional(),
})

/** Tags a customer can pick on the feedback screen. */
export const FEEDBACK_TAGS = ["Short wait", "Clear updates", "Friendly staff", "Easy to join", "Took too long", "Confusing"] as const

/** "Book a demo" from the contact page. */
export const ContactBody = z.object({
  name: PersonName,
  email: z.string().trim().email("Check the email address"),
  businessName: z.string().trim().min(1, "Business name is required").max(80),
  kind: BusinessKind,
  locations: z.enum(["1", "2-5", "6-20", "20+"]),
  message: z.string().trim().max(1000).optional(),
})
