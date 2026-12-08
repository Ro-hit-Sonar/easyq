"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { ContactBody } from "@easyq/contracts";

import { api, errorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type Field = "name" | "email" | "businessName" | "kind" | "locations" | "message";
type Values = Record<Field, string>;
type Errors = Partial<Record<Field, string>>;

const KINDS = [
  { value: "clinic", label: "Clinic" },
  { value: "bank", label: "Bank" },
  { value: "government", label: "Government office" },
  { value: "salon", label: "Salon" },
  { value: "restaurant", label: "Restaurant" },
  { value: "other", label: "Other" },
];

const LOCATIONS = [
  { value: "1", label: "1" },
  { value: "2-5", label: "2–5" },
  { value: "6-20", label: "6–20" },
  { value: "20+", label: "20+" },
];

/** Friendlier wording for the enum fields, whose schema messages are generic. */
const FALLBACK: Partial<Record<Field, string>> = {
  kind: "Choose a type of business",
  locations: "Choose how many locations",
};

const INITIAL: Values = {
  name: "",
  email: "",
  businessName: "",
  kind: "",
  locations: "1",
  message: "",
};

const CONTROL =
  "w-full rounded-field border-0 bg-[#F4F4F4] px-4 text-[16px] text-ink placeholder:text-[#6E727A] focus:outline focus:outline-2 focus:outline-indigo";

function Chevron() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#4A4F5A"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function FieldShell({
  id,
  label,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-[14px] font-semibold">
        {label}
        {optional && <span className="font-normal text-slate"> Optional</span>}
      </label>
      {children}
      {error && (
        <span id={`${id}-error`} className="text-[13px] font-medium text-[#B42318]">
          {error}
        </span>
      )}
    </div>
  );
}

/**
 * The "Book a demo" form from `Contact.dc.html`. Checks input against the
 * shared `ContactBody` schema, then posts through the API client.
 */
export function ContactForm() {
  const uid = useId();
  const [values, setValues] = useState<Values>(INITIAL);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const idFor = (field: Field) => `${uid}-${field}`;

  const set = (field: Field) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const control = (field: Field) => ({
    id: idFor(field),
    name: field,
    value: values[field],
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `${idFor(field)}-error` : undefined,
  });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setFormError(null);

    const parsed = ContactBody.safeParse({
      ...values,
      message: values.message.trim() ? values.message : undefined,
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as Field | undefined;
        if (field && !next[field]) next[field] = FALLBACK[field] ?? issue.message;
      }
      setErrors(next);
      return;
    }

    setBusy(true);
    try {
      await api.public.contact(parsed.data);
      setSent(true);
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const card =
    "box-border flex flex-[1_1_480px] flex-col gap-[18px] rounded-bento bg-white p-6 sm:p-9";

  if (sent) {
    return (
      <div className={cn(card, "items-start")} role="status">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-lime">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0B0D12" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12l5 5 9-10" />
          </svg>
        </span>
        <h2 className="m-0 text-[28px] font-medium tracking-[-0.01em]">
          Thanks, we&rsquo;ll reply within one working day
        </h2>
        <p className="m-0 text-[16px] leading-[1.5] text-slate">
          We&rsquo;ll write to {values.email.trim()} to pick a time for your demo.
        </p>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className={card} aria-label="Book a demo">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FieldShell id={idFor("name")} label="Your name" error={errors.name}>
          <input
            {...control("name")}
            type="text"
            autoComplete="name"
            placeholder="Full name"
            onChange={(e) => set("name")(e.target.value)}
            className={cn(CONTROL, "h-[52px]")}
          />
        </FieldShell>
        <FieldShell id={idFor("email")} label="Work email" error={errors.email}>
          <input
            {...control("email")}
            type="email"
            autoComplete="email"
            placeholder="you@business.com"
            onChange={(e) => set("email")(e.target.value)}
            className={cn(CONTROL, "h-[52px]")}
          />
        </FieldShell>
      </div>

      <FieldShell id={idFor("businessName")} label="Business name" error={errors.businessName}>
        <input
          {...control("businessName")}
          type="text"
          autoComplete="organization"
          placeholder="e.g. City Clinic"
          onChange={(e) => set("businessName")(e.target.value)}
          className={cn(CONTROL, "h-[52px]")}
        />
      </FieldShell>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FieldShell id={idFor("kind")} label="Type of business" error={errors.kind}>
          <div className="relative">
            <select
              {...control("kind")}
              onChange={(e) => set("kind")(e.target.value)}
              className={cn(
                CONTROL,
                "h-[52px] appearance-none pr-10",
                !values.kind && "text-[#6E727A]",
              )}
            >
              <option value="" disabled>
                Choose one
              </option>
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
            <Chevron />
          </div>
        </FieldShell>
        <FieldShell id={idFor("locations")} label="Locations" error={errors.locations}>
          <div className="relative">
            <select
              {...control("locations")}
              onChange={(e) => set("locations")(e.target.value)}
              className={cn(CONTROL, "h-[52px] appearance-none pr-10")}
            >
              {LOCATIONS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
            <Chevron />
          </div>
        </FieldShell>
      </div>

      <FieldShell
        id={idFor("message")}
        label="How do people wait today?"
        optional
        error={errors.message}
      >
        <textarea
          {...control("message")}
          rows={4}
          placeholder="Tokens, a paper list, a crowded room…"
          onChange={(e) => set("message")(e.target.value)}
          className={cn(CONTROL, "h-[110px] resize-y py-3.5")}
        />
      </FieldShell>

      {formError && (
        <p role="alert" className="m-0 rounded-field bg-error px-4 py-3 text-[14px] text-ink">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        aria-busy={busy}
        className="flex h-14 items-center justify-center rounded-full border-0 bg-lime text-[17px] font-semibold text-ink disabled:opacity-60 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-indigo"
      >
        {busy ? "Sending…" : "Request a demo"}
      </button>
      <span className="text-center text-[13px] text-slate">
        We reply within one working day.
      </span>
    </form>
  );
}
