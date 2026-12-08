"use client"

import { useState } from "react"
import { InviteStaffBody, type Counter, type Staff } from "@easyq/contracts"
import { Check, Link2, Loader2, Plus, Trash2 } from "lucide-react"
import { AdminMain, LoadState, PageTitle, Pill } from "@/components/admin/kit"
import { AppHeader } from "@/components/app-header"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useLive } from "@/hooks/use-live"
import { useToast } from "@/hooks/use-toast"
import { api, errorMessage } from "@/lib/api-client"
import { timeAgo } from "@/lib/staff-format"
import { cn } from "@/lib/utils"

const ROLE_LABEL: Record<Staff["role"], string> = { owner: "Owner", manager: "Manager", staff: "Counter staff" }
const AVATARS = ["bg-indigo text-white", "bg-graphite text-white", "bg-indigo-100 text-[#1E2A8A]", "bg-lime text-ink"]
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("")

const selectClass = "h-9 rounded-[10px] bg-surface px-2.5 text-[0.875rem] disabled:opacity-60"

export default function StaffPage() {
  const { data, connection, refresh } = useLive(
    async () => {
      const [staff, counters] = await Promise.all([api.staff.list(), api.counters.list()])
      return { staff: staff.staff, counters: counters.counters }
    },
    30_000,
  )
  const [inviteOpen, setInviteOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const { toast } = useToast()

  const act = async (key: string, fn: () => Promise<unknown>, done?: string) => {
    setBusy(key)
    try {
      await fn()
      if (done) toast({ title: done })
    } catch (error) {
      toast({ title: "That didn’t work", description: errorMessage(error), variant: "destructive" })
    } finally {
      await refresh()
      setBusy(null)
    }
  }

  return (
    <div className="min-h-screen bg-surface text-ink">
      <AppHeader active="Staff" />
      <AdminMain>
        <PageTitle
          aside={
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="flex h-12 items-center gap-2 rounded-full bg-lime px-5 text-[0.9375rem] font-semibold"
            >
              <Plus className="h-4 w-4" /> Invite staff
            </button>
          }
        >
          Staff
        </PageTitle>

        {!data ? (
          <LoadState connection={connection} label="your team" />
        ) : (
          <div className="overflow-x-auto rounded-panel bg-white">
            <table className="w-full min-w-[860px] text-left text-[0.9375rem]">
              <thead>
                <tr className="border-b border-[#ECECEC] text-[0.8125rem] text-slate">
                  {["Name", "Email", "Role", "Counter", "Status", "Last active", ""].map((h) => (
                    <th key={h} className="px-6 py-4 font-normal">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.staff.map((s, i) => (
                  <StaffRow
                    key={s.id}
                    member={s}
                    counters={data.counters}
                    avatar={s.role === "owner" ? "bg-lime text-ink" : AVATARS[i % AVATARS.length]!}
                    busy={busy !== null}
                    onUpdate={(body) => void act(s.id, () => api.staff.update(s.id, body))}
                    onRemove={() => void act(s.id, () => api.staff.remove(s.id), `${s.name} removed`)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-[0.875rem] text-slate">
          Counter staff call and serve tickets. Managers can also edit queues and see reports. Send each invited person their
          invite link: they sign in through it and join your team.
        </p>
      </AdminMain>

      <InviteDialog
        open={inviteOpen}
        counters={data?.counters ?? []}
        onOpenChange={setInviteOpen}
        onInvite={async (body) => {
          const { staff } = await api.staff.invite(body)
          await refresh()
          const copied = staff.invitePath ? await copyInvite(staff.invitePath) : false
          toast({
            title: `${body.email} invited`,
            description: copied ? "Invite link copied. Send it to them." : "Copy their invite link from the list.",
          })
        }}
      />
    </div>
  )
}

function StaffRow({
  member: s,
  counters,
  avatar,
  busy,
  onUpdate,
  onRemove,
}: {
  member: Staff
  counters: Counter[]
  avatar: string
  busy: boolean
  onUpdate: (body: { role?: "manager" | "staff"; counterId?: string | null }) => void
  onRemove: () => void
}) {
  const [confirm, setConfirm] = useState(false)
  const owner = s.role === "owner"
  return (
    <tr className="border-b border-surface last:border-b-0">
      <td className="px-6 py-3.5">
        <span className="flex items-center gap-3 font-semibold">
          <span className={cn("flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-xs font-bold", avatar)}>
            {initials(s.name)}
          </span>
          {s.name}
        </span>
      </td>
      <td className="max-w-[220px] truncate px-6 py-3.5 text-slate">{s.email}</td>
      <td className="px-6 py-3.5">
        {owner ? (
          "Owner"
        ) : (
          <select
            aria-label={`${s.name}'s role`}
            value={s.role}
            disabled={busy}
            onChange={(e) => onUpdate({ role: e.target.value as "manager" | "staff" })}
            className={selectClass}
          >
            <option value="staff">{ROLE_LABEL.staff}</option>
            <option value="manager">{ROLE_LABEL.manager}</option>
          </select>
        )}
      </td>
      <td className="px-6 py-3.5">
        {owner ? (
          "–"
        ) : (
          <select
            aria-label={`${s.name}'s counter`}
            value={s.counterId ?? ""}
            disabled={busy}
            onChange={(e) => onUpdate({ counterId: e.target.value || null })}
            className={selectClass}
          >
            <option value="">–</option>
            {counters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </td>
      <td className="px-6 py-3.5">
        <span className="inline-flex items-center gap-2">
          <Pill tone={s.status} />
          {s.invitePath && <CopyInviteButton path={s.invitePath} name={s.name} />}
        </span>
      </td>
      <td className="px-6 py-3.5 text-slate">{timeAgo(s.lastActiveAt)}</td>
      <td className="px-6 py-3.5 text-right">
        {!owner &&
          (confirm ? (
            <span className="inline-flex items-center gap-1.5">
              <button type="button" onClick={onRemove} disabled={busy} className="rounded-full bg-error px-3 py-1.5 text-[0.8125rem] font-semibold text-[#8A2418]">
                Remove
              </button>
              <button type="button" onClick={() => setConfirm(false)} className="rounded-full px-3 py-1.5 text-[0.8125rem] text-slate">
                Keep
              </button>
            </span>
          ) : (
            <button
              type="button"
              aria-label={`Remove ${s.name}`}
              onClick={() => setConfirm(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate hover:bg-error hover:text-ink"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          ))}
      </td>
    </tr>
  )
}

function InviteDialog({
  open,
  counters,
  onOpenChange,
  onInvite,
}: {
  open: boolean
  counters: Counter[]
  onOpenChange: (open: boolean) => void
  onInvite: (body: { name: string; email: string; role: "manager" | "staff"; counterId: string | null }) => Promise<void>
}) {
  const [form, setForm] = useState({ name: "", email: "", role: "staff" as "manager" | "staff", counterId: "" })
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const body = { ...form, counterId: form.counterId || null }
    const parsed = InviteStaffBody.safeParse(body)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check the details")
    setSending(true)
    setError(null)
    try {
      await onInvite(body)
      setForm({ name: "", email: "", role: "staff", counterId: "" })
      onOpenChange(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  const field = "h-[52px] w-full rounded-field bg-[#F4F4F4] px-4 text-base outline-none focus:bg-white focus:ring-2 focus:ring-indigo"
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[460px] rounded-panel p-7">
        <DialogHeader className="text-left">
          <DialogTitle className="text-[1.625rem] font-medium">Invite staff</DialogTitle>
          <DialogDescription className="text-slate">They’ll appear as invited until they open their invite link and sign in.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <label className="flex flex-col gap-2 text-[0.875rem] font-semibold">
            Name
            <input className={field} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" />
          </label>
          <label className="flex flex-col gap-2 text-[0.875rem] font-semibold">
            Work email
            <input
              className={field}
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@business.com"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-2 text-[0.875rem] font-semibold">
              Role
              <select className={field} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as "manager" | "staff" })}>
                <option value="staff">Counter staff</option>
                <option value="manager">Manager</option>
              </select>
            </label>
            <label className="flex flex-col gap-2 text-[0.875rem] font-semibold">
              Counter
              <select className={field} value={form.counterId} onChange={(e) => setForm({ ...form, counterId: e.target.value })}>
                <option value="">None yet</option>
                {counters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {error && (
            <p className="rounded-field bg-error px-4 py-3 text-[0.875rem] text-[#8A2418]" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={sending}
            className="flex h-[54px] items-center justify-center gap-2 rounded-full bg-lime text-base font-semibold disabled:opacity-60"
          >
            {sending && <Loader2 className="h-4 w-4 animate-spin" />}
            Send invite
          </button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Copies the full invite link for a path like `/invite/<token>`. */
async function copyInvite(path: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(`${window.location.origin}${path}`)
    return true
  } catch {
    return false
  }
}

function CopyInviteButton({ path, name }: { path: string; name: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      aria-label={`Copy invite link for ${name}`}
      onClick={() =>
        void copyInvite(path).then((ok) => {
          if (!ok) return window.prompt("Copy this invite link", `${window.location.origin}${path}`)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        })
      }
      className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[0.8125rem] font-semibold text-ink hover:bg-mist"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy invite link"}
    </button>
  )
}
