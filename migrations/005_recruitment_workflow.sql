-- DBMart recruitment lifecycle: evaluation, final interviews, offers and onboarding.
ALTER TABLE public.job_applications
  DROP CONSTRAINT IF EXISTS job_applications_status_check;
ALTER TABLE public.job_applications
  ADD CONSTRAINT job_applications_status_check CHECK (status IN (
    'pending','reviewed','invited','rejected','interview_submitted','interview_reviewed',
    'shortlisted','final_interview','offer_pending','offer_declined','onboarding','hired','withdrawn'
  ));

CREATE TABLE IF NOT EXISTS public.job_recruitment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.job_applications(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  from_status text,
  to_status text,
  note text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS job_recruitment_events_application_idx
  ON public.job_recruitment_events(application_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.job_interview_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL UNIQUE REFERENCES public.job_applications(id) ON DELETE CASCADE,
  reviewer_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  communication_score integer NOT NULL CHECK (communication_score BETWEEN 1 AND 5),
  role_knowledge_score integer NOT NULL CHECK (role_knowledge_score BETWEEN 1 AND 5),
  problem_solving_score integer NOT NULL CHECK (problem_solving_score BETWEEN 1 AND 5),
  experience_score integer NOT NULL CHECK (experience_score BETWEEN 1 AND 5),
  professionalism_score integer NOT NULL CHECK (professionalism_score BETWEEN 1 AND 5),
  overall_score numeric(3,2) NOT NULL,
  recommendation text NOT NULL CHECK (recommendation IN ('shortlisted','hold','rejected')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.job_final_interviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL UNIQUE REFERENCES public.job_applications(id) ON DELETE CASCADE,
  scheduled_at timestamptz NOT NULL,
  timezone text NOT NULL DEFAULT 'Africa/Lagos',
  meeting_url text,
  location text,
  notes text,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','cancelled','rescheduled')),
  compensation_frequency text NOT NULL DEFAULT 'Monthly',
  offer_terms text,
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (meeting_url IS NULL OR meeting_url ~* '^https?://')
);

CREATE TABLE IF NOT EXISTS public.job_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL UNIQUE REFERENCES public.job_applications(id) ON DELETE CASCADE,
  role_title text NOT NULL,
  employment_type text NOT NULL,
  compensation_amount numeric(12,2) NOT NULL CHECK (compensation_amount >= 0),
  currency text NOT NULL DEFAULT 'NGN',
  start_date date NOT NULL,
  expires_at timestamptz NOT NULL,
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','expired','revoked')),
  responded_at timestamptz,
  compensation_frequency text NOT NULL DEFAULT 'Monthly',
  offer_terms text,
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.job_onboarding_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.job_applications(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','done','blocked')),
  assigned_to text,
  due_date date,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(application_id, title)
);
CREATE INDEX IF NOT EXISTS job_onboarding_tasks_application_idx
  ON public.job_onboarding_tasks(application_id, created_at);

ALTER TABLE public.job_recruitment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_interview_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_final_interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_onboarding_tasks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.job_recruitment_events, public.job_interview_reviews,
  public.job_final_interviews, public.job_offers, public.job_onboarding_tasks
  FROM anon, authenticated;
GRANT ALL ON public.job_recruitment_events, public.job_interview_reviews,
  public.job_final_interviews, public.job_offers, public.job_onboarding_tasks
  TO service_role;

COMMENT ON TABLE public.job_recruitment_events IS 'Append-only audit trail for DBMart recruitment decisions and stage changes.';
COMMENT ON TABLE public.job_interview_reviews IS 'Structured human evaluation of submitted candidate interviews.';
COMMENT ON TABLE public.job_final_interviews IS 'Final interview scheduling and outcome tracking.';
COMMENT ON TABLE public.job_offers IS 'Private candidate offer acceptance/decline workflow. Token hashes only.';
COMMENT ON TABLE public.job_onboarding_tasks IS 'Internal onboarding checklist for hired candidates.';
