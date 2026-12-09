-- CreateTable
CREATE TABLE "demo_baselines" (
    "business_id" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "saved_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "demo_baselines_pkey" PRIMARY KEY ("business_id")
);

-- CreateIndex
CREATE INDEX "tickets_business_id_status_idx" ON "tickets"("business_id", "status");

ALTER TABLE "demo_baselines" ENABLE ROW LEVEL SECURITY;

-- ===========================================================================
-- Session 8: the demo account. A visitor's changes are gone the next morning, and the
-- demo logins can't be taken over (password/email changes are undone within minutes).
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- daily_stats for the last `days` finished days (nightly: 7; the demo seed: 61).
-- ---------------------------------------------------------------------------
CREATE FUNCTION easyq.refresh_daily_stats(days int) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  stats int;
BEGIN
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
  WHERE t.service_day < local.today AND t.service_day >= local.today - days
  GROUP BY t.business_id, t.queue_id, t.service_day
  ON CONFLICT (queue_id, service_day) DO UPDATE SET
    joined = EXCLUDED.joined,
    served = EXCLUDED.served,
    no_shows = EXCLUDED.no_shows,
    "left" = EXCLUDED."left",
    avg_wait_seconds = EXCLUDED.avg_wait_seconds,
    avg_service_seconds = EXCLUDED.avg_service_seconds;
  GET DIAGNOSTICS stats = ROW_COUNT;
  RETURN stats;
END;
$$;

-- ---------------------------------------------------------------------------
-- The demo's seeded state, saved by `pnpm db:seed:demo` once the seed is in. The seed stays
-- the one source of truth: the reset below restores whatever this captured.
-- ---------------------------------------------------------------------------
CREATE FUNCTION easyq.save_demo_baseline(biz text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  logins jsonb := '[]'::jsonb;
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    EXECUTE $q$
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', u.id::text, 'email', u.email, 'encrypted_password', u.encrypted_password, 'raw_user_meta_data', u.raw_user_meta_data
      )), '[]'::jsonb)
      FROM auth.users u
      WHERE u.id::text IN (SELECT user_id FROM public.staff WHERE business_id = $1 AND user_id IS NOT NULL)
    $q$ INTO logins USING biz;
  END IF;

  INSERT INTO demo_baselines (business_id, snapshot, saved_at)
  VALUES (biz, jsonb_build_object(
    'business', (SELECT to_jsonb(b) FROM businesses b WHERE b.id = biz),
    'settings', (SELECT to_jsonb(s) FROM settings s WHERE s.business_id = biz),
    'queues', (SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at), '[]'::jsonb) FROM queues q WHERE q.business_id = biz),
    'counters', (SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.created_at), '[]'::jsonb) FROM counters c WHERE c.business_id = biz),
    'counterQueues', (SELECT coalesce(jsonb_agg(to_jsonb(cq)), '[]'::jsonb) FROM counter_queues cq JOIN counters c ON c.id = cq.counter_id WHERE c.business_id = biz),
    'staff', (SELECT coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) FROM staff s WHERE s.business_id = biz),
    'logins', logins
  ), now())
  ON CONFLICT (business_id) DO UPDATE SET snapshot = EXCLUDED.snapshot, saved_at = now();
END;
$$;

-- ---------------------------------------------------------------------------
-- Undo any change to the demo logins (a visitor holding the shared session can call Supabase
-- Auth directly to change the password or email). Runs every 5 minutes and nightly.
-- ---------------------------------------------------------------------------
CREATE FUNCTION easyq.restore_demo_logins() RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  restored int := 0;
BEGIN
  IF to_regclass('auth.users') IS NULL THEN
    RETURN 0;
  END IF;
  EXECUTE $q$
    UPDATE auth.users u SET
      email = l->>'email',
      encrypted_password = l->>'encrypted_password',
      raw_user_meta_data = l->'raw_user_meta_data',
      updated_at = now()
    FROM public.demo_baselines d, jsonb_array_elements(d.snapshot->'logins') l
    WHERE u.id::text = l->>'id'
      AND (u.email IS DISTINCT FROM l->>'email'
        OR u.encrypted_password IS DISTINCT FROM l->>'encrypted_password'
        OR u.raw_user_meta_data IS DISTINCT FROM l->'raw_user_meta_data')
  $q$;
  GET DIAGNOSTICS restored = ROW_COUNT;
  RETURN restored;
END;
$$;

-- ---------------------------------------------------------------------------
-- Nightly demo reset: keep two months of history, and put the business, settings, queues,
-- counters and team back to the baseline. Anything a visitor added is deleted.
-- ---------------------------------------------------------------------------
CREATE FUNCTION easyq.reset_demo() RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  r record;
  today date;
  reset int := 0;
BEGIN
  FOR r IN
    SELECT b.id, b.timezone, d.snapshot AS snap
    FROM businesses b JOIN demo_baselines d ON d.business_id = b.id
    WHERE b.is_demo
  LOOP
    today := (now() AT TIME ZONE r.timezone)::date;

    -- History older than two months.
    DELETE FROM tickets WHERE business_id = r.id AND service_day < today - 60;
    DELETE FROM feedback WHERE business_id = r.id AND created_at < now() - interval '61 days';
    DELETE FROM daily_stats WHERE business_id = r.id AND service_day < today - 60;
    DELETE FROM queue_day_counters qd USING queues q
      WHERE qd.queue_id = q.id AND q.business_id = r.id AND qd.service_day < today - 60;

    -- Business details and settings.
    UPDATE businesses b SET
      name = x.name, slug = x.slug, kind = x.kind, address = x.address, timezone = x.timezone, display_key = x.display_key
    FROM jsonb_populate_record(NULL::businesses, r.snap->'business') x
    WHERE b.id = r.id;
    DELETE FROM settings WHERE business_id = r.id;
    INSERT INTO settings SELECT * FROM jsonb_populate_record(NULL::settings, r.snap->'settings');

    -- Queues: visitors' new services go (with their tickets); seeded ones get their values back.
    DELETE FROM queues WHERE business_id = r.id
      AND id NOT IN (SELECT x->>'id' FROM jsonb_array_elements(r.snap->'queues') x);
    INSERT INTO queues SELECT * FROM jsonb_populate_recordset(NULL::queues, r.snap->'queues')
    ON CONFLICT (id) DO UPDATE SET
      slug = EXCLUDED.slug, name = EXCLUDED.name, prefix = EXCLUDED.prefix, is_open = EXCLUDED.is_open,
      max_size = EXCLUDED.max_size, service_minutes = EXCLUDED.service_minutes;

    -- Counters and which queues they serve.
    DELETE FROM counters WHERE business_id = r.id
      AND id NOT IN (SELECT x->>'id' FROM jsonb_array_elements(r.snap->'counters') x);
    INSERT INTO counters SELECT * FROM jsonb_populate_recordset(NULL::counters, r.snap->'counters')
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, is_active = EXCLUDED.is_active, is_paused = EXCLUDED.is_paused;
    DELETE FROM counter_queues cq USING counters c WHERE cq.counter_id = c.id AND c.business_id = r.id;
    INSERT INTO counter_queues SELECT * FROM jsonb_populate_recordset(NULL::counter_queues, r.snap->'counterQueues');

    -- The team.
    DELETE FROM staff WHERE business_id = r.id
      AND id NOT IN (SELECT x->>'id' FROM jsonb_array_elements(r.snap->'staff') x);
    INSERT INTO staff SELECT * FROM jsonb_populate_recordset(NULL::staff, r.snap->'staff')
    ON CONFLICT (id) DO UPDATE SET
      user_id = EXCLUDED.user_id, name = EXCLUDED.name, email = EXCLUDED.email, role = EXCLUDED.role,
      counter_id = EXCLUDED.counter_id, status = EXCLUDED.status, invite_token = EXCLUDED.invite_token;

    reset := reset + 1;
  END LOOP;

  PERFORM easyq.restore_demo_logins();
  RETURN reset;
END;
$$;

-- ---------------------------------------------------------------------------
-- The nightly job now also resets the demo, and uses refresh_daily_stats.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION easyq.nightly() RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  ended int;
  stats int;
  anonymised int;
  pruned int;
  demos int;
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
  stats := easyq.refresh_daily_stats(7);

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

  -- 5. The demo goes back to its seeded state, with two months of history.
  demos := easyq.reset_demo();

  RETURN jsonb_build_object('ended', ended, 'stats', stats, 'anonymised', anonymised, 'pushPruned', pruned, 'demosReset', demos);
END;
$$;

-- The minute tick now also runs the demo simulation: give it longer before pg_net stops waiting.
CREATE OR REPLACE FUNCTION easyq.tick() RETURNS bigint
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
    timeout_milliseconds := 30000
  );
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA easyq FROM PUBLIC;

DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('easyq-demo-logins', '*/5 * * * *', 'SELECT easyq.restore_demo_logins()');
  END IF;
END;
$do$;
