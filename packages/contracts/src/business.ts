import { z } from "zod"
import { Business, BusinessKind, Counter, Id, OpeningHours, Queue, Settings, Staff } from "./common"

export const GetBusinessResponse = z.object({
  business: Business,
  settings: Settings,
  /** Secret for the TV display link (`/display/:businessId?key=`). Owner only. */
  displayKey: z.string(),
})

export const UpdateBusinessBody = z
  .object({
    name: z.string().trim().min(1).max(80),
    kind: BusinessKind,
    address: z.string().trim().max(160),
  })
  .partial()
export const BusinessResponse = z.object({ business: Business })

export const UpdateSettingsBody = Settings.partial()
export const SettingsResponse = z.object({ settings: Settings })

/** Setup steps 2 to 4 in one request: the business, its services and counters, and team invites. */
export const OnboardingBody = z.object({
  businessName: z.string().trim().min(1, "Business name is required").max(80),
  kind: BusinessKind,
  address: z.string().trim().max(160).default(""),
  openingHours: z.array(OpeningHours).default([]),
  queues: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Name each service").max(60),
        serviceMinutes: z.number().int().min(1).max(120).default(5),
      }),
    )
    .min(1, "Add at least one service")
    .max(26),
  /** Each counter lists the services it serves by their position in `queues`. */
  counters: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Name each counter").max(40),
        queues: z.array(z.number().int().nonnegative()).min(1, "Each counter serves at least one service"),
      }),
    )
    .max(50),
  invites: z.array(z.object({ email: z.string().trim().email("Check the email address"), role: z.enum(["manager", "staff"]) })).max(50),
})
export const OnboardingResponse = z.object({
  business: Business,
  queues: z.array(Queue),
  counters: z.array(Counter),
  staff: z.array(Staff),
})

export const CounterParams = z.object({ id: Id })
export const ListCountersResponse = z.object({ counters: z.array(Counter) })
export const CreateCounterBody = z.object({
  name: z.string().trim().min(1).max(40),
  queueIds: z.array(Id).default([]),
})
export const UpdateCounterBody = z
  .object({
    name: z.string().trim().min(1).max(40),
    queueIds: z.array(Id),
    isActive: z.boolean(),
    isPaused: z.boolean(),
  })
  .partial()
export const CounterResponse = z.object({ counter: Counter })

export const StaffParams = z.object({ id: Id })
export const ListStaffResponse = z.object({ staff: z.array(Staff) })
export const InviteStaffBody = z.object({
  name: z.string().trim().min(1).max(60),
  email: z.string().email(),
  role: z.enum(["manager", "staff"]).default("staff"),
  counterId: Id.nullable().optional(),
})
export const UpdateStaffBody = z
  .object({ name: z.string().trim().min(1).max(60), role: z.enum(["manager", "staff"]), counterId: Id.nullable() })
  .partial()
export const StaffResponse = z.object({ staff: Staff })
