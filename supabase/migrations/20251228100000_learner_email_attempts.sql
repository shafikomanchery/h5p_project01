-- Learner completions keyed by email (no auth.users required)

alter table public.course_attempts
  alter column user_id drop not null;

alter table public.course_attempts
  add column if not exists email text;

alter table public.course_attempts
  add constraint course_attempts_email_lowercase
  check (email is null or email = lower(email));

create unique index if not exists course_attempts_course_email_uidx
  on public.course_attempts (course_id, email)
  where email is not null;

comment on index course_attempts_course_email_uidx is
  'Used for learner attempt upserts by email';

alter table public.course_attempts
  add constraint course_attempts_actor_check
  check (user_id is not null or email is not null);