-- ============================================================================
-- StudyOS — Phase 2 Initial PostgreSQL Schema & Row Level Security (RLS)
-- ============================================================================

-- Enable pgcrypto for gen_random_uuid() if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- 1.1 Profiles (1-to-1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) > 0),
  class_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1.2 Subjects
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  color TEXT NOT NULL DEFAULT 'violet' CHECK (
    color IN ('violet', 'blue', 'emerald', 'amber', 'rose', 'cyan')
  ),
  code TEXT,
  teacher TEXT,
  target_hours_per_week NUMERIC(4, 1) NOT NULL DEFAULT 6.0 CHECK (
    target_hours_per_week > 0 AND target_hours_per_week <= 60
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1.3 Timetable (day_of_week: 0 = Monday ... 6 = Sunday)
CREATE TABLE IF NOT EXISTS public.timetable (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  topic TEXT,
  room TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT timetable_end_after_start CHECK (end_time > start_time)
);

-- 1.4 Homework & Tasks
CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  description TEXT,
  due_date DATE,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (
    priority IN ('low', 'medium', 'high')
  ),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'completed')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1.5 Exams
CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  exam_date DATE NOT NULL,
  start_time TEXT,
  room TEXT,
  syllabus_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1.6 Study Sessions (schema prepared for Phase 4 Focus Mode persistence)
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 2. INDEXES FOR USER-OWNED QUERIES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_subjects_user_id
  ON public.subjects(user_id);

CREATE INDEX IF NOT EXISTS idx_timetable_user_day_time
  ON public.timetable(user_id, day_of_week, start_time);

CREATE INDEX IF NOT EXISTS idx_timetable_subject_id
  ON public.timetable(subject_id);

CREATE INDEX IF NOT EXISTS idx_tasks_user_status_due
  ON public.tasks(user_id, status, due_date);

CREATE INDEX IF NOT EXISTS idx_tasks_subject_id
  ON public.tasks(subject_id);

CREATE INDEX IF NOT EXISTS idx_exams_user_date
  ON public.exams(user_id, exam_date);

CREATE INDEX IF NOT EXISTS idx_exams_subject_id
  ON public.exams(subject_id);

CREATE INDEX IF NOT EXISTS idx_study_sessions_user_started
  ON public.study_sessions(user_id, started_at DESC);

-- ============================================================================
-- 3. AUTOMATIC TIMESTAMP & SIGNUP PROFILE TRIGGERS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tasks_updated_at ON public.tasks;
CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Automatically create/sync student profile when a new auth user registers
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  extracted_name TEXT;
  extracted_class TEXT;
BEGIN
  extracted_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'Student'), '@', 1)
  );
  extracted_class := NULLIF(trim(NEW.raw_user_meta_data ->> 'class_name'), '');

  INSERT INTO public.profiles (id, full_name, class_name)
  VALUES (NEW.id, extracted_name, extracted_class)
  ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        class_name = COALESCE(EXCLUDED.class_name, public.profiles.class_name);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) — ENABLE ON ALL TABLES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5. RLS POLICIES (SELECT, INSERT, UPDATE, DELETE)
-- ============================================================================

-- 5.1 PROFILES (enforced via auth.uid() = id)
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own"
  ON public.profiles FOR DELETE
  TO authenticated
  USING (auth.uid() = id);

-- 5.2 SUBJECTS (enforced via auth.uid() = user_id)
DROP POLICY IF EXISTS "subjects_select_own" ON public.subjects;
CREATE POLICY "subjects_select_own"
  ON public.subjects FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "subjects_insert_own" ON public.subjects;
CREATE POLICY "subjects_insert_own"
  ON public.subjects FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "subjects_update_own" ON public.subjects;
CREATE POLICY "subjects_update_own"
  ON public.subjects FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "subjects_delete_own" ON public.subjects;
CREATE POLICY "subjects_delete_own"
  ON public.subjects FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 5.3 TIMETABLE (enforces user ownership AND prevents referencing another user's subject_id)
DROP POLICY IF EXISTS "timetable_select_own" ON public.timetable;
CREATE POLICY "timetable_select_own"
  ON public.timetable FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "timetable_insert_own" ON public.timetable;
CREATE POLICY "timetable_insert_own"
  ON public.timetable FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.subjects s
      WHERE s.id = subject_id AND s.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "timetable_update_own" ON public.timetable;
CREATE POLICY "timetable_update_own"
  ON public.timetable FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.subjects s
      WHERE s.id = subject_id AND s.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "timetable_delete_own" ON public.timetable;
CREATE POLICY "timetable_delete_own"
  ON public.timetable FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 5.4 TASKS (enforces user ownership AND validates optional subject_id ownership)
DROP POLICY IF EXISTS "tasks_select_own" ON public.tasks;
CREATE POLICY "tasks_select_own"
  ON public.tasks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "tasks_insert_own" ON public.tasks;
CREATE POLICY "tasks_insert_own"
  ON public.tasks FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND (
      subject_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.subjects s
        WHERE s.id = subject_id AND s.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "tasks_update_own" ON public.tasks;
CREATE POLICY "tasks_update_own"
  ON public.tasks FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND (
      subject_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.subjects s
        WHERE s.id = subject_id AND s.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "tasks_delete_own" ON public.tasks;
CREATE POLICY "tasks_delete_own"
  ON public.tasks FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 5.5 EXAMS (enforces user ownership AND validates optional subject_id ownership)
DROP POLICY IF EXISTS "exams_select_own" ON public.exams;
CREATE POLICY "exams_select_own"
  ON public.exams FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "exams_insert_own" ON public.exams;
CREATE POLICY "exams_insert_own"
  ON public.exams FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND (
      subject_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.subjects s
        WHERE s.id = subject_id AND s.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "exams_update_own" ON public.exams;
CREATE POLICY "exams_update_own"
  ON public.exams FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND (
      subject_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.subjects s
        WHERE s.id = subject_id AND s.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "exams_delete_own" ON public.exams;
CREATE POLICY "exams_delete_own"
  ON public.exams FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 5.6 STUDY_SESSIONS (enforces user ownership AND validates optional subject_id ownership)
DROP POLICY IF EXISTS "study_sessions_select_own" ON public.study_sessions;
CREATE POLICY "study_sessions_select_own"
  ON public.study_sessions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "study_sessions_insert_own" ON public.study_sessions;
CREATE POLICY "study_sessions_insert_own"
  ON public.study_sessions FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND (
      subject_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.subjects s
        WHERE s.id = subject_id AND s.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "study_sessions_update_own" ON public.study_sessions;
CREATE POLICY "study_sessions_update_own"
  ON public.study_sessions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND (
      subject_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.subjects s
        WHERE s.id = subject_id AND s.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "study_sessions_delete_own" ON public.study_sessions;
CREATE POLICY "study_sessions_delete_own"
  ON public.study_sessions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);