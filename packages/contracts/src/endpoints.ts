import { Ok } from "./common"
import { endpoint } from "./endpoint"
import * as C from "./customer"
import * as Q from "./queues"
import * as T from "./tickets"
import * as B from "./business"
import * as I from "./insights"
import * as S from "./system"
import * as A from "./account"

/**
 * The v1 API. Both backends (Next.js route handlers now, NestJS later)
 * implement exactly these, and the web API client is built from them.
 */
export const endpoints = {
  // Customer · public, rate limited
  getVenue: endpoint({ method: "GET", path: "/v1/public/venues/:slug", access: "public", params: C.SlugParams, response: C.GetVenueResponse }),
  getPublicQueue: endpoint({ method: "GET", path: "/v1/public/queues/:slug", access: "public", params: C.SlugParams, response: C.GetPublicQueueResponse }),
  joinQueue: endpoint({ method: "POST", path: "/v1/public/queues/:id/tickets", access: "public", params: C.QueueIdParams, body: C.JoinQueueBody, response: C.TicketResponse }),
  getTicket: endpoint({ method: "GET", path: "/v1/public/tickets/:token", access: "public", params: C.TokenParams, response: C.TicketResponse }),
  leaveQueue: endpoint({ method: "POST", path: "/v1/public/tickets/:token/leave", access: "public", params: C.TokenParams, response: C.TicketResponse }),
  checkIn: endpoint({ method: "POST", path: "/v1/public/tickets/:token/check-in", access: "public", params: C.TokenParams, response: C.TicketResponse }),
  rejoin: endpoint({ method: "POST", path: "/v1/public/tickets/:token/rejoin", access: "public", params: C.TokenParams, response: C.TicketResponse }),
  subscribePush: endpoint({ method: "POST", path: "/v1/public/tickets/:token/push", access: "public", params: C.TokenParams, body: C.PushSubscriptionBody, response: Ok }),
  moveBack: endpoint({ method: "POST", path: "/v1/public/tickets/:token/move-back", access: "public", params: C.TokenParams, response: C.TicketResponse }),
  contact: endpoint({ method: "POST", path: "/v1/public/contact", access: "public", body: C.ContactBody, response: Ok }),
  sendFeedback: endpoint({ method: "POST", path: "/v1/public/tickets/:token/feedback", access: "public", params: C.TokenParams, body: C.FeedbackBody, response: Ok }),

  demoSession: endpoint({ method: "POST", path: "/v1/public/demo/session", access: "public", body: A.DemoSessionBody, response: A.DemoSessionResponse }),

  getInvite: endpoint({ method: "GET", path: "/v1/public/invites/:token", access: "public", params: A.InviteParams, response: A.InvitePreviewResponse }),

  // Account · any signed-in user
  me: endpoint({ method: "GET", path: "/v1/me", access: "user", response: A.MeResponse }),
  acceptInvite: endpoint({ method: "POST", path: "/v1/invites/:token/accept", access: "user", params: A.InviteParams, response: A.MeResponse }),

  // Queues · owner, staff
  listQueues: endpoint({ method: "GET", path: "/v1/queues", access: "staff", response: Q.ListQueuesResponse }),
  createQueue: endpoint({ method: "POST", path: "/v1/queues", access: "owner", body: Q.CreateQueueBody, response: Q.QueueResponse }),
  updateQueue: endpoint({ method: "PATCH", path: "/v1/queues/:id", access: "staff", params: Q.QueueParams, body: Q.UpdateQueueBody, response: Q.QueueResponse }),
  deleteQueue: endpoint({ method: "DELETE", path: "/v1/queues/:id", access: "owner", params: Q.QueueParams, response: Ok }),
  callNext: endpoint({ method: "POST", path: "/v1/queues/:id/call-next", access: "staff", params: Q.QueueParams, body: Q.CallNextBody, response: Q.CallNextResponse }),

  // Tickets · owner, staff
  markServed: endpoint({ method: "POST", path: "/v1/tickets/:id/served", access: "staff", params: T.TicketParams, response: T.StaffTicketResponse }),
  markNoShow: endpoint({ method: "POST", path: "/v1/tickets/:id/no-show", access: "staff", params: T.TicketParams, response: T.StaffTicketResponse }),
  callAgain: endpoint({ method: "POST", path: "/v1/tickets/:id/call-again", access: "staff", params: T.TicketParams, response: T.StaffTicketResponse }),
  transferTicket: endpoint({ method: "POST", path: "/v1/tickets/:id/transfer", access: "staff", params: T.TicketParams, body: T.TransferBody, response: T.StaffTicketResponse }),
  removeTicket: endpoint({ method: "DELETE", path: "/v1/tickets/:id", access: "staff", params: T.TicketParams, response: Ok }),

  // Business · owner
  getBusiness: endpoint({ method: "GET", path: "/v1/business", access: "owner", response: B.GetBusinessResponse }),
  updateBusiness: endpoint({ method: "PATCH", path: "/v1/business", access: "owner", body: B.UpdateBusinessBody, response: B.BusinessResponse }),
  updateSettings: endpoint({ method: "PATCH", path: "/v1/business/settings", access: "owner", body: B.UpdateSettingsBody, response: B.SettingsResponse }),
  onboarding: endpoint({ method: "POST", path: "/v1/onboarding", access: "user", body: B.OnboardingBody, response: B.OnboardingResponse }),
  listCounters: endpoint({ method: "GET", path: "/v1/counters", access: "staff", response: B.ListCountersResponse }),
  createCounter: endpoint({ method: "POST", path: "/v1/counters", access: "owner", body: B.CreateCounterBody, response: B.CounterResponse }),
  updateCounter: endpoint({ method: "PATCH", path: "/v1/counters/:id", access: "staff", params: B.CounterParams, body: B.UpdateCounterBody, response: B.CounterResponse }),
  deleteCounter: endpoint({ method: "DELETE", path: "/v1/counters/:id", access: "owner", params: B.CounterParams, response: Ok }),
  listStaff: endpoint({ method: "GET", path: "/v1/staff", access: "owner", response: B.ListStaffResponse }),
  inviteStaff: endpoint({ method: "POST", path: "/v1/staff", access: "owner", body: B.InviteStaffBody, response: B.StaffResponse }),
  updateStaff: endpoint({ method: "PATCH", path: "/v1/staff/:id", access: "owner", params: B.StaffParams, body: B.UpdateStaffBody, response: B.StaffResponse }),
  removeStaff: endpoint({ method: "DELETE", path: "/v1/staff/:id", access: "owner", params: B.StaffParams, response: Ok }),

  // Insights · owner, display key
  analyticsOverview: endpoint({ method: "GET", path: "/v1/analytics/overview", access: "owner", query: I.AnalyticsQuery, response: I.AnalyticsOverviewResponse }),
  display: endpoint({ method: "GET", path: "/v1/display/:businessId", access: "display", params: I.DisplayParams, query: I.DisplayQuery, response: I.DisplayResponse }),

  // System · public
  health: endpoint({ method: "GET", path: "/v1/health", access: "public", response: S.HealthResponse }),

  // Jobs · Supabase pg_cron → pg_net, x-job-secret header
  jobTick: endpoint({ method: "POST", path: "/v1/internal/jobs/tick", access: "internal", response: S.JobTickResponse }),
} as const

export type Endpoints = typeof endpoints
export type EndpointName = keyof Endpoints
