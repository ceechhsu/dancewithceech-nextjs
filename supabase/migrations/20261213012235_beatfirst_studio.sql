-- Studio scores use a different chart and unlock rule from the original game.
-- Keep the records append-only. An upload retry cannot replace an earlier score.
create table public.beatfirst_studio_attempts (
  user_id text not null,
  attempt_id uuid not null,
  level_id smallint not null check (level_id between 1 and 12),
  score smallint not null check (score between 0 and 100),
  hits smallint not null check (hits between 0 and total),
  total smallint not null check (total between 1 and 32),
  best_streak smallint not null check (best_streak between 0 and hits),
  completed_at timestamptz not null,
  saved_at timestamptz not null default now(),
  primary key (user_id, attempt_id)
);

create index beatfirst_studio_recent_idx on public.beatfirst_studio_attempts
  (user_id, completed_at desc, saved_at desc, attempt_id desc);
create index beatfirst_studio_level_best_idx on public.beatfirst_studio_attempts
  (level_id, user_id, score desc, saved_at, attempt_id);

-- Only an explicit public nickname is eligible for the board. Saving a score
-- does not register a profile, and opting out preserves the reserved nickname.
create table public.beatfirst_studio_profiles (
  user_id text primary key,
  display_name text not null check (
    char_length(display_name) between 3 and 20
    and display_name ~ '^[A-Za-z0-9 ._-]+$'
    and display_name = btrim(display_name)
    and display_name not like '%  %'
  ),
  listed boolean not null default false
);
create unique index beatfirst_studio_name_idx on public.beatfirst_studio_profiles (lower(display_name));

alter table public.beatfirst_studio_attempts enable row level security;
alter table public.beatfirst_studio_profiles enable row level security;
revoke all on table public.beatfirst_studio_attempts, public.beatfirst_studio_profiles
  from public, anon, authenticated, service_role;
grant select, insert on table public.beatfirst_studio_attempts to service_role;
grant select, insert, update on table public.beatfirst_studio_profiles to service_role;

-- Compute the whole history in one snapshot without returning it to the app
-- or relying on PostgREST's row limit. Show recent rounds in playing order,
-- even if a device uploads older attempts later.
create function public.beatfirst_studio_progress(p_user_id text)
returns table (best_scores jsonb, attempt_count bigint, recent jsonb)
language sql stable security invoker
set search_path = ''
as $$
  with levels as (
    select level_id, max(score) as best, count(*) as rounds
    from public.beatfirst_studio_attempts
    where user_id = p_user_id
    group by level_id
  ), recent as (
    select attempt_id, level_id, score, hits, total, best_streak, completed_at, saved_at
    from public.beatfirst_studio_attempts
    where user_id = p_user_id
    order by completed_at desc, saved_at desc, attempt_id desc
    limit 5
  )
  select coalesce(jsonb_object_agg(level_id, best), '{}'::jsonb),
    coalesce(sum(rounds), 0)::bigint,
    coalesce((select jsonb_agg(jsonb_build_object(
      'id', attempt_id, 'levelId', level_id, 'score', score,
      'hits', hits, 'total', total, 'bestStreak', best_streak, 'completedAt', completed_at
    ) order by completed_at desc, saved_at desc, attempt_id desc) from recent), '[]'::jsonb)
  from levels;
$$;

-- The server strips user_id after determining which row belongs to the player.
-- Ties share a rank. Use server recording time, then owner, to break cutoff ties.
create function public.beatfirst_studio_top_ten(p_level_id integer)
returns table (user_id text, display_name text, score smallint, rank bigint)
language sql stable security invoker
set search_path = ''
as $$
  with best as (
    select distinct on (a.user_id) a.user_id, p.display_name, a.score, a.saved_at
    from public.beatfirst_studio_attempts as a
    join public.beatfirst_studio_profiles as p on p.user_id = a.user_id and p.listed
    where a.level_id = p_level_id
    order by a.user_id, a.score desc, a.saved_at, a.attempt_id
  )
  select best.user_id, best.display_name, best.score, rank() over (order by best.score desc)
  from best
  order by best.score desc, best.saved_at, best.user_id
  limit 10;
$$;

revoke all on function public.beatfirst_studio_progress(text), public.beatfirst_studio_top_ten(integer)
  from public, anon, authenticated, service_role;
grant execute on function public.beatfirst_studio_progress(text), public.beatfirst_studio_top_ten(integer)
  to service_role;
