-- CreateTable
CREATE TABLE "businesses" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "address" TEXT NOT NULL DEFAULT '',
    "timezone" TEXT NOT NULL,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "display_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "businesses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "settings" (
    "business_id" TEXT NOT NULL,
    "hold_time_seconds" INTEGER NOT NULL,
    "almost_turn_position" INTEGER NOT NULL,
    "max_queue_size" INTEGER,
    "opening_hours" JSONB NOT NULL,
    "welcome_message" TEXT NOT NULL,
    "move_back_places" INTEGER NOT NULL,
    "target_wait_minutes" INTEGER NOT NULL,
    "push_alerts" BOOLEAN NOT NULL,
    "counter_sound" BOOLEAN NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("business_id")
);

-- CreateTable
CREATE TABLE "queues" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "is_open" BOOLEAN NOT NULL DEFAULT true,
    "max_size" INTEGER,
    "service_minutes" INTEGER NOT NULL DEFAULT 5,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "queues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "counters" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_paused" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "counters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "counter_queues" (
    "counter_id" TEXT NOT NULL,
    "queue_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "counter_queues_pkey" PRIMARY KEY ("counter_id","queue_id")
);

-- CreateTable
CREATE TABLE "staff" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "counter_id" TEXT,
    "status" TEXT NOT NULL,
    "invited_at" TIMESTAMPTZ(3) NOT NULL,
    "last_active_at" TIMESTAMPTZ(3),

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tickets" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "queue_id" TEXT NOT NULL,
    "service_day" DATE NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "counter_id" TEXT,
    "joined_at" TIMESTAMPTZ(3) NOT NULL,
    "called_at" TIMESTAMPTZ(3),
    "checked_in_at" TIMESTAMPTZ(3),
    "served_at" TIMESTAMPTZ(3),
    "ended_at" TIMESTAMPTZ(3),
    "replaced_by_id" TEXT,
    "moved_back_at" TIMESTAMPTZ(3),

    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "queue_day_counters" (
    "queue_id" TEXT NOT NULL,
    "service_day" DATE NOT NULL,
    "last_number" INTEGER NOT NULL,

    CONSTRAINT "queue_day_counters_pkey" PRIMARY KEY ("queue_id","service_day")
);

-- CreateTable
CREATE TABLE "ticket_events" (
    "id" BIGSERIAL NOT NULL,
    "ticket_id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "queue_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "from_status" TEXT,
    "to_status" TEXT NOT NULL,
    "counter_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "queue_id" TEXT NOT NULL,
    "ticket_id" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "tags" TEXT[],
    "comment" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contacts" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "business_name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "locations" TEXT NOT NULL,
    "message" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_subscriptions" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "ticket_id" TEXT,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_stats" (
    "business_id" TEXT NOT NULL,
    "queue_id" TEXT NOT NULL,
    "service_day" DATE NOT NULL,
    "joined" INTEGER NOT NULL DEFAULT 0,
    "served" INTEGER NOT NULL DEFAULT 0,
    "no_shows" INTEGER NOT NULL DEFAULT 0,
    "left" INTEGER NOT NULL DEFAULT 0,
    "avg_wait_seconds" INTEGER,
    "avg_service_seconds" INTEGER,

    CONSTRAINT "daily_stats_pkey" PRIMARY KEY ("queue_id","service_day")
);

-- CreateIndex
CREATE UNIQUE INDEX "businesses_slug_key" ON "businesses"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "businesses_display_key_key" ON "businesses"("display_key");

-- CreateIndex
CREATE UNIQUE INDEX "queues_slug_key" ON "queues"("slug");

-- CreateIndex
CREATE INDEX "queues_business_id_idx" ON "queues"("business_id");

-- CreateIndex
CREATE INDEX "counters_business_id_idx" ON "counters"("business_id");

-- CreateIndex
CREATE INDEX "counter_queues_queue_id_idx" ON "counter_queues"("queue_id");

-- CreateIndex
CREATE INDEX "staff_business_id_email_idx" ON "staff"("business_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "tickets_token_key" ON "tickets"("token");

-- CreateIndex
CREATE INDEX "tickets_queue_id_status_joined_at_number_idx" ON "tickets"("queue_id", "status", "joined_at", "number");

-- CreateIndex
CREATE INDEX "tickets_business_id_service_day_idx" ON "tickets"("business_id", "service_day");

-- CreateIndex
CREATE UNIQUE INDEX "tickets_queue_id_service_day_number_key" ON "tickets"("queue_id", "service_day", "number");

-- CreateIndex
CREATE INDEX "ticket_events_ticket_id_idx" ON "ticket_events"("ticket_id");

-- CreateIndex
CREATE INDEX "ticket_events_queue_id_created_at_idx" ON "ticket_events"("queue_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "feedback_ticket_id_key" ON "feedback"("ticket_id");

-- CreateIndex
CREATE INDEX "feedback_business_id_created_at_idx" ON "feedback"("business_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint");

-- CreateIndex
CREATE INDEX "push_subscriptions_ticket_id_idx" ON "push_subscriptions"("ticket_id");

-- CreateIndex
CREATE INDEX "daily_stats_business_id_service_day_idx" ON "daily_stats"("business_id", "service_day");

-- AddForeignKey
ALTER TABLE "settings" ADD CONSTRAINT "settings_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queues" ADD CONSTRAINT "queues_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counters" ADD CONSTRAINT "counters_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counter_queues" ADD CONSTRAINT "counter_queues_counter_id_fkey" FOREIGN KEY ("counter_id") REFERENCES "counters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counter_queues" ADD CONSTRAINT "counter_queues_queue_id_fkey" FOREIGN KEY ("queue_id") REFERENCES "queues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff" ADD CONSTRAINT "staff_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff" ADD CONSTRAINT "staff_counter_id_fkey" FOREIGN KEY ("counter_id") REFERENCES "counters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_queue_id_fkey" FOREIGN KEY ("queue_id") REFERENCES "queues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_counter_id_fkey" FOREIGN KEY ("counter_id") REFERENCES "counters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_day_counters" ADD CONSTRAINT "queue_day_counters_queue_id_fkey" FOREIGN KEY ("queue_id") REFERENCES "queues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_events" ADD CONSTRAINT "ticket_events_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_stats" ADD CONSTRAINT "daily_stats_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written additions (not generated by Prisma)
-- ---------------------------------------------------------------------------

-- Ticket history: one row when a ticket is created and one per status, queue or counter change.
-- Living in the database means services stay unchanged and NestJS gets it for free.
CREATE FUNCTION record_ticket_event() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO ticket_events (ticket_id, business_id, queue_id, type, from_status, to_status, counter_id)
    VALUES (NEW.id, NEW.business_id, NEW.queue_id, 'created', NULL, NEW.status, NEW.counter_id);
  ELSIF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.queue_id IS DISTINCT FROM OLD.queue_id
     OR NEW.counter_id IS DISTINCT FROM OLD.counter_id
     OR NEW.called_at IS DISTINCT FROM OLD.called_at THEN
    INSERT INTO ticket_events (ticket_id, business_id, queue_id, type, from_status, to_status, counter_id)
    VALUES (
      NEW.id, NEW.business_id, NEW.queue_id,
      CASE
        WHEN NEW.queue_id IS DISTINCT FROM OLD.queue_id THEN 'transferred'
        WHEN NEW.status IS DISTINCT FROM OLD.status THEN 'status_changed'
        WHEN NEW.counter_id IS DISTINCT FROM OLD.counter_id THEN 'counter_changed'
        ELSE 'called_again'
      END,
      OLD.status, NEW.status, NEW.counter_id
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER tickets_record_event
AFTER INSERT OR UPDATE ON tickets
FOR EACH ROW EXECUTE FUNCTION record_ticket_event();

-- Row Level Security on every table, with no policies: Supabase's anon and authenticated
-- roles can read nothing through the REST API. Prisma connects as the table owner, which
-- bypasses RLS; the services enforce permissions. Session 6 adds policies where needed.
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE queues ENABLE ROW LEVEL SECURITY;
ALTER TABLE counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE counter_queues ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE queue_day_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_stats ENABLE ROW LEVEL SECURITY;
