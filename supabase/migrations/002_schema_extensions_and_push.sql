-- ============================================================================
-- StudyOS — Phase 1 Schema Extensions, Notifications & Web Push Tables
-- Idempotent migration: safe to run on existing databases with live data.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. EXTEND PROFILES TABLE
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS school_name TEXT,
  ADD COLUMN IF NOT EXISTS stream_or_board TEXT,
  ADD COLUMN IF NOT EXISTS academic_year TEXT DEFAULT '2026–27',
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS avatar_color TEXT NOT NULL DEFAULT 'violet',
  ADD COLUMN IF NOT EXISTS daily_goal_hours NUMERIC(4, 1) NOT NULL DEFAULT 5.0,
  ADD COLUMN IF NOT EXISTS default_focus_minutes INTEGER NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS default_break_minutes INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS strict_lockdown_default BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS alarm_sound_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS exam_alert_days INTEGER NOT NULL DEFAULT 7,
  ADD COLUMN IF NOT EXISTS default_period_minutes INTEGER NOT NULL DEFAULT 60,
  ADD COLUMN IF NOT EXISTS timezone TEXT;

-- ============================================================================
-- 2. EXTEND EXAMS, TASKS & TIMETABLE TABLES
-- ============================================================================

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS readiness_percent INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS repeat_days SMALLINT[] DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS last_completed_date TEXT DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_user_recurring
  ON public.tasks(user_id)
  WHERE repeat_days IS NOT NULL;

ALTER TABLE public.timetable
  ADD COLUMN IF NOT EXISTS batch_id UUID DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_timetable_user_batch
  ON public.timetable(user_id, batch_id)
  WHERE batch_id IS NOT NULL;

-- ============================================================================
-- 2B. ENSURE ON DELETE CASCADE ON ALL USER-OWNED TABLES -> auth.users(id)
-- ============================================================================

DO $$
DECLARE
  target RECORD;
  fk_rec RECORD;
  has_cascade BOOLEAN;
BEGIN
  FOR target IN
    SELECT * FROM (VALUES
      ('profiles', 'id'),
      ('subjects', 'user_id'),
      ('tasks', 'user_id'),
      ('exams', 'user_id'),
      ('timetable', 'user_id'),
      ('study_sessions', 'user_id'),
      ('user_notifications', 'user_id'),
      ('push_subscriptions', 'user_id')
    ) AS t(tbl_name, col_name)
  LOOP
    has_cascade := false;

    FOR fk_rec IN
      SELECT c.conname, c.confdeltype
      FROM pg_constraint c
      JOIN pg_class rel ON rel.oid = c.conrelid
      JOIN pg_namespace ns ON ns.oid = rel.relnamespace
      JOIN pg_attribute a ON a.attrelid = rel.oid AND a.attnum = c.conkey[1]
      WHERE ns.nspname = 'public'
        AND rel.relname = target.tbl_name
        AND c.contype = 'f'
        AND array_length(c.conkey, 1) = 1
        AND a.attname = target.col_name
        AND c.confrelid = 'auth.users'::regclass
    LOOP
      IF fk_rec.confdeltype = 'c' THEN
        has_cascade := true;
      ELSE
        EXECUTE format(
          'ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I',
          target.tbl_name,
          fk_rec.conname
        );
      END IF;
    END LOOP;

    IF NOT has_cascade THEN
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES auth.users(id) ON DELETE CASCADE',
        target.tbl_name,
        target.tbl_name || '_' || target.col_name || '_auth_fkey',
        target.col_name
      );
    END IF;
  END LOOP;
END $$;

-- ============================================================================
-- 3. USER NOTIFICATIONS TABLE (Per-user dedupe_key isolation)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'system',
  url TEXT NOT NULL DEFAULT '/dashboard',
  dedupe_key TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  push_sent_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_notifications
  ADD COLUMN IF NOT EXISTS push_sent_at TIMESTAMPTZ DEFAULT NULL;

-- Normalize any legacy 'general' rows to 'system'
UPDATE public.user_notifications
SET category = 'system'
WHERE category = 'general';

-- Drop any legacy single-column UNIQUE constraint/index on dedupe_key alone
-- so multiple users never collide on daily keys.
DO $$
DECLARE
  con_name TEXT;
  idx_name TEXT;
BEGIN
  FOR con_name IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE n.nspname = 'public'
      AND t.relname = 'user_notifications'
      AND c.contype = 'u'
      AND array_length(c.conkey, 1) = 1
      AND EXISTS (
        SELECT 1
        FROM pg_attribute a
        WHERE a.attrelid = t.oid
          AND a.attnum = c.conkey[1]
          AND a.attname = 'dedupe_key'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.user_notifications DROP CONSTRAINT IF EXISTS %I', con_name);
  END LOOP;

  FOR idx_name IN
    SELECT i.relname
    FROM pg_index ix
    JOIN pg_class i ON ix.indexrelid = i.oid
    JOIN pg_class t ON ix.indrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE n.nspname = 'public'
      AND t.relname = 'user_notifications'
      AND ix.indisunique = true
      AND ix.indisprimary = false
      AND ix.indnatts = 1
      AND EXISTS (
        SELECT 1
        FROM pg_attribute a
        WHERE a.attrelid = t.oid
          AND a.attnum = ix.indkey[0]
          AND a.attname = 'dedupe_key'
      )
  LOOP
    EXECUTE format('DROP INDEX IF EXISTS public.%I', idx_name);
  END LOOP;
END $$;

-- Deduplicate any existing duplicate (user_id, dedupe_key) pairs before creating index
DELETE FROM public.user_notifications a
USING public.user_notifications b
WHERE a.ctid < b.ctid
  AND a.user_id = b.user_id
  AND a.dedupe_key IS NOT NULL
  AND a.dedupe_key = b.dedupe_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_notifications_user_dedupe
  ON public.user_notifications(user_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_created
  ON public.user_notifications(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_notifications_unread
  ON public.user_notifications(user_id, is_read)
  WHERE is_read = false;

ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_notifications_select_own" ON public.user_notifications;
CREATE POLICY "user_notifications_select_own"
  ON public.user_notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_notifications_insert_own" ON public.user_notifications;
CREATE POLICY "user_notifications_insert_own"
  ON public.user_notifications FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_notifications_update_own" ON public.user_notifications;
CREATE POLICY "user_notifications_update_own"
  ON public.user_notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_notifications_delete_own" ON public.user_notifications;
CREATE POLICY "user_notifications_delete_own"
  ON public.user_notifications FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- 4. PUSH SUBSCRIPTIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  timezone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS timezone TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
  ON public.push_subscriptions(user_id);

DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at
  BEFORE UPDATE ON public.push_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "push_subscriptions_select_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_select_own"
  ON public.push_subscriptions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "push_subscriptions_insert_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_insert_own"
  ON public.push_subscriptions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "push_subscriptions_update_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_update_own"
  ON public.push_subscriptions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "push_subscriptions_delete_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_delete_own"
  ON public.push_subscriptions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
