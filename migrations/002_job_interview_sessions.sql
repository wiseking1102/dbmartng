-- Private token-authenticated interviews for DBMart applicants.
create table if not exists public.job_interview_sessions (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.job_applications(id) on delete cascade,
  token_hash text not null unique,
  status text not null default 'invited' check (status in ('invited','in_progress','submitted','expired','revoked')),
  expires_at timestamptz not null,
  started_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.job_interview_responses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.job_interview_sessions(id) on delete cascade,
  question_key text not null,
  question_text text not null,
  answer text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, question_key)
);
create index if not exists job_interview_sessions_status_idx on public.job_interview_sessions(status);
create index if not exists job_interview_sessions_expiry_idx on public.job_interview_sessions(expires_at);
create index if not exists job_interview_responses_session_idx on public.job_interview_responses(session_id, position);
alter table public.job_interview_sessions enable row level security;
alter table public.job_interview_responses enable row level security;
revoke all on table public.job_interview_sessions from anon, authenticated;
revoke all on table public.job_interview_responses from anon, authenticated;
grant all on table public.job_interview_sessions to service_role;
grant all on table public.job_interview_responses to service_role;
comment on table public.job_interview_sessions is 'Private, token-authenticated interview sessions for DBMart job applicants. Access only through trusted server routes.';
comment on table public.job_interview_responses is 'Candidate interview answers. Access only through trusted server routes.';
