import { z } from "zod"
import { Business, Counter, Id, Queue, Role, Settings, Staff } from "./common"

export const GetBusinessResponse = z.object({ business: Business, settings: Settings })

export const UpdateSettingsBody = Settings.partial()
export const SettingsResponse = z.object({ settings: Settings })

export const OnboardingBody = z.object({
  businessName: z.string().trim().min(1).max(80),
  timezone: z.string().min(1),
  queues: z.array(z.object({ name: z.string().trim().min(1).max(60) })).min(1),
  counters: z.array(z.object({ name: z.string().trim().min(1).max(40) })),
  invites: z.array(z.object({ email: z.string().email(), role: Role })),
})
export const OnboardingResponse = z.object({
  business: Business,
  queues: z.array(Queue),
  counters: z.array(Counter),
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
  role: Role.default("staff"),
  counterId: Id.nullable().optional(),
})
export const UpdateStaffBody = z
  .object({ name: z.string().trim().min(1).max(60), role: Role, counterId: Id.nullable() })
  .partial()
export const StaffResponse = z.object({ staff: Staff })
