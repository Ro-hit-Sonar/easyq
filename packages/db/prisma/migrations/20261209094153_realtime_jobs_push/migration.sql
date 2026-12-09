-- Session 7: live updates, scheduled jobs and turn alerts.
-- Everything Supabase-only (Realtime, pg_cron, pg_net, Vault, auth.uid()) is guarded, so this
-- migration also applies to plain Postgres (local dev, CI tests), where those parts are skipped.

-- ---------------------------------------------------------------------------
-- Push subscriptions: one per browser per ticket, each alert sent once.
-- ---------------------------------------------------------------------------
DELETE FROM "push_subscriptions" WHERE "ticket_id" IS NULL;

ALTER TABLE "push_subscriptions" ADD COLUMN     "almost_sent_at" TIMESTAMPTZ(3),
ADD COLUMN     "turn_sent_at" TIMESTAMPTZ(3),
ALTER COLUMN "ticket_id" SET NOT NULL;

ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Functions live in their own schema: Supabase's REST API only exposes `public`,
-- so none of these can be called from the browser.
-- ---------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS easyq;
REVOKE ALL ON SCHEMA easyq FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- Live updates: a content-free "changed" message on Supabase Realtime for every change to a
-- queue's tickets, the queue itself or its counters. Topics: queue:<id> (customers, TV) and
-- business:<id> (staff). Browsers re-fetch through the API, so the message carries no data.
-- ---------------------------------------------------------------------------
CREATE FUNCTION easyq.signal(topic text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF to_regprocedure('realtime.send(jsonb,text,text,boolean)') IS NOT NULL THEN
    EXECUTE 'SELECT realtime.send($1, $2, $3, true)' USING '{}'::jsonb, 'changed', topic;
  END IF;
END;
$$;

CREATE FUNCTION easyq.broadcast_queue_change() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  rec record := COALESCE(NEW, OLD);
  biz text;
BEGIN
  IF TG_TABLE_NAME = 'tickets' THEN
    PERFORM easyq.signal('queue:' || rec.queue_id);
    IF TG_OP = 'UPDATE' AND NEW.queue_id IS DISTINCT FROM OLD.queue_id THEN
      PERFORM easyq.signal('queue:' || OLD.queue_id);
    END IF;
    PERFORM easyq.signal('business:' || rec.business_id);
  ELSIF TG_TABLE_NAME = 'queues' THEN
    PERFORM easyq.signal('queue:' || rec.id);
    PERFORM easyq.signal('business:' || rec.business_id);
  ELSIF TG_TABLE_NAME = 'counters' THEN
    PERFORM easyq.signal('business:' || rec.business_id);
    -- A counter's name and pause state show on its queues' ticket and TV pages.
    PERFORM easyq.signal('queue:' || cq.queue_id) FROM counter_queues cq WHERE cq.counter_id = rec.id;
  ELSIF TG_TABLE_NAME = 'counter_queues' THEN
    PERFORM easyq.signal('queue:' || rec.queue_id);
    SELECT business_id INTO biz FROM queues WHERE id = rec.queue_id;
    IF biz IS NOT NULL THEN PERFORM easyq.signal('business:' || biz); END IF;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER tickets_broadcast AFTER INSERT OR UPDATE OR DELETE ON tickets
FOR EACH ROW EXECUTE FUNCTION easyq.broadcast_queue_change();
CREATE TRIGGER queues_broadcast AFTER INSERT OR UPDATE OR DELETE ON queues
FOR EACH ROW EXECUTE FUNCTION easyq.broadcast_queue_change();
CREATE TRIGGER counters_broadcast AFTER INSERT OR UPDATE OR DELETE ON counters
FOR EACH ROW EXECUTE FUNCTION easyq.broadcast_queue_change();
CREATE TRIGGER counter_queues_broadcast AFTER INSERT OR UPDATE OR DELETE ON counter_queues
FOR EACH ROW EXECUTE FUNCTION easyq.broadcast_queue_change();

-- Who may listen. Queue topics: anyone (customers are anonymous; the message is empty).
-- Business topics: signed-in members of that business only.
DO $do$
BEGIN
  IF to_regclass('realtime.messages') IS NOT NULL AND to_regprocedure('auth.uid()') IS NOT NULL THEN
    -- Reads staff with the owner's rights: staff has RLS on and no policies.
    EXECUTE $f$
      CREATE FUNCTION easyq.is_member_topic(topic text) RETURNS boolean
      LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $sql$
        SELECT EXISTS (
          SELECT 1 FROM public.staff s
          WHERE s.user_id = (SELECT auth.uid())::text AND 'business:' || s.business_id = topic
        )
      $sql$
    $f$;
    EXECUTE 'REVOKE ALL ON FUNCTION easyq.is_member_topic(text) FROM PUBLIC';
    EXECUTE 'GRANT USAGE ON SCHEMA easyq TO authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION easyq.is_member_topic(text) TO authenticated';

    EXECUTE $p$
      CREATE POLICY "easyq queue signals" ON realtime.messages FOR SELECT TO anon, authenticated
      USING (realtime.messages.extension = 'broadcast' AND (SELECT realtime.topic()) LIKE 'queue:%')
    $p$;
    EXECUTE $p$
      CREATE POLICY "easyq business signals" ON realtime.messages FOR SELECT TO authenticated
      USING (
        realtime.messages.extension = 'broadcast'
        AND (SELECT realtime.topic()) LIKE 'business:%'
        AND easyq.is_member_topic((SELECT realtime.topic()))
      )
    $p$;
  END IF;
END;
$do$;

-- ---------------------------------------------------------------------------
-- Minute job: pg_cron → pg_net → POST <easyq_tick_url> with the x-job-secret header.
-- The URL and secret live in Supabase Vault (pnpm db:jobs:setup), never in git.
-- ---------------------------------------------------------------------------
CREATE FUNCTION easyq.tick() RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE
  url text;
  secret text;
BEGIN
  EXECUTE 'SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = $1' INTO url USING 'easyq_tick_url';
  EXECUTE 'SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = $1' INTO secret USING 'easyq_job_secret';
  IF url IS NULL OR secret IS NULL THEN
    RAISE NOTICE 'easyq.tick: run pnpm db:jobs:setup to store easyq_tick_url and easyq_job_secret';
    RETURN NULL;
  END IF;
  RETURN net.http_post(
    url := url,
    headers := jsonb_build_object('content-type', 'application/json', 'x-job-secret', secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Nightly job, plain SQL inside the database (03:00 IST).
-- "Today" is each business's own calendar day, like service_day.
-- ---------------------------------------------------------------------------
CREATE FUNCTION easyq.nightly() RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  ended int;
  stats int;
  anonymised int;
  pruned int;
BEGIN
  -- 1. End tickets left over from earlier days: nobody will call them now.
  WITH local AS (
    SELECT id, (now() AT TIME ZONE timezone)::date AS today FROM businesses
  )
  UPDATE tickets t SET
    status = CASE t.status WHEN 'waiting' THEN 'left' WHEN 'called' THEN 'missed' ELSE 'served' END,
    served_at = CASE WHEN t.status = 'serving' THEN COALESCE(t.served_at, now()) ELSE t.served_at END,
    ended_at = now()
  FROM local
  WHERE t.business_id = local.id AND t.service_day < local.today AND t.status IN ('waiting', 'called', 'serving');
  GET DIAGNOSTICS ended = ROW_COUNT;

  -- 2. Per queue per day totals for the last 7 finished days (recomputed, so a skipped night catches up).
  WITH local AS (
    SELECT id, (now() AT TIME ZONE timezone)::date AS today FROM businesses
  )
  INSERT INTO daily_stats (business_id, queue_id, service_day, joined, served, no_shows, "left", avg_wait_seconds, avg_service_seconds)
  SELECT
    t.business_id, t.queue_id, t.service_day,
    count(*),
    count(*) FILTER (WHERE t.status = 'served'),
    count(*) FILTER (WHERE t.status IN ('no_show', 'missed')),
    count(*) FILTER (WHERE t.status = 'left'),
    round(avg(extract(epoch FROM t.called_at - t.joined_at)) FILTER (WHERE t.called_at IS NOT NULL))::int,
    round(avg(extract(epoch FROM t.served_at - t.called_at)) FILTER (WHERE t.status = 'served' AND t.called_at IS NOT NULL AND t.served_at IS NOT NULL))::int
  FROM tickets t JOIN local ON local.id = t.business_id
  WHERE t.service_day < local.today AND t.service_day >= local.today - 7
  GROUP BY t.business_id, t.queue_id, t.service_day
  ON CONFLICT (queue_id, service_day) DO UPDATE SET
    joined = EXCLUDED.joined,
    served = EXCLUDED.served,
    no_shows = EXCLUDED.no_shows,
    "left" = EXCLUDED."left",
    avg_wait_seconds = EXCLUDED.avg_wait_seconds,
    avg_service_seconds = EXCLUDED.avg_service_seconds;
  GET DIAGNOSTICS stats = ROW_COUNT;

  -- 3. Tickets older than 90 days keep their numbers and times but lose the customer's name.
  UPDATE tickets SET name = 'Guest'
  WHERE service_day < current_date - 90 AND name <> 'Guest';
  GET DIAGNOSTICS anonymised = ROW_COUNT;

  -- 4. Push subscriptions are only useful while their ticket is in the queue.
  DELETE FROM push_subscriptions p
  USING tickets t
  WHERE p.ticket_id = t.id
    AND (t.status NOT IN ('waiting', 'called', 'serving') OR p.created_at < now() - interval '2 days');
  GET DIAGNOSTICS pruned = ROW_COUNT;

  RETURN jsonb_build_object('ended', ended, 'stats', stats, 'anonymised', anonymised, 'pushPruned', pruned);
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA easyq FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- Schedules, where pg_cron and pg_net exist (Supabase). Plain Postgres skips this.
-- ---------------------------------------------------------------------------
DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron')
     AND EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_net') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
    CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
    PERFORM cron.schedule('easyq-tick', '* * * * *', 'SELECT easyq.tick()');
    PERFORM cron.schedule('easyq-nightly', '30 21 * * *', 'SELECT easyq.nightly()');
  END IF;
END;
$do$;
