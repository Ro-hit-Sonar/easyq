import { z } from "zod"
import { Id, Role } from "./common"

/** The signed-in person's place in a business. Null until they set one up or accept an invite. */
export const Membership = z.object({
  businessId: Id,
  businessName: z.string(),
  role: Role,
  staffId: Id,
  counterId: Id.nullable(),
  /** The shared demo business: changes reset nightly, and sign-out only ends this browser's session. */
  isDemo: z.boolean(),
})
export type Membership = z.infer<typeof Membership>

export const MeResponse = z.object({
  user: z.object({ id: z.string(), email: z.string(), name: z.string() }),
  membership: Membership.nullable(),
})
export type MeResponse = z.infer<typeof MeResponse>

export const InviteParams = z.object({ token: z.string().min(16) })

/** What the invite page shows before the person signs in. Never includes other team members. */
export const InvitePreviewResponse = z.object({
  invite: z.object({
    businessName: z.string(),
    role: Role,
    email: z.string(),
  }),
})

/** "Try the demo": which demo login to sign in as. */
export const DemoSessionBody = z.object({ role: z.enum(["owner", "staff"]) })

/** A Supabase session for the demo account; the browser hands it to `supabase.auth.setSession()`. */
export const DemoSessionResponse = z.object({
  session: z.object({ accessToken: z.string().min(1), refreshToken: z.string().min(1) }),
})
