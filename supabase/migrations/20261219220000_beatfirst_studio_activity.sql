-- No public Data API clients. An event cannot update scores or grant access.
create table public.beatfirst_studio_activity (
  round_id uuid not null,
  event text not null check (event in ('start','end','signin')),
  session_id uuid not null,
  browser_id uuid not null,
  user_id text,
  level_id smallint not null check (level_id between 0 and 24),
  active_ms integer not null check (active_ms between 0 and 60000),
  score smallint check (score between 0 and 100),
  recorded_at timestamptz not null default now(),
  primary key (round_id,event),
  check ((event = 'signin') = (level_id = 0)),
  check (event <> 'signin' or user_id is not null),
  check (event = 'end' or (active_ms = 0 and score is null))
);
alter table public.beatfirst_studio_activity enable row level security;
revoke all on table public.beatfirst_studio_activity from public, anon, authenticated, service_role;
grant select,insert on table public.beatfirst_studio_activity to service_role;
create index beatfirst_studio_activity_time on public.beatfirst_studio_activity(recorded_at,round_id,event);
select cron.schedule('beatfirst-studio-activity-expiry','37 4 * * *',
  $$delete from public.beatfirst_studio_activity where recorded_at < now() - interval '60 days'$$);
