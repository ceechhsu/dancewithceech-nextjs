-- Transferred passes can unlock the next level without entering the Top 10.
alter table public.beatfirst_studio_attempts add column guest_pass boolean not null default false;

-- One best per listed player. Equal scores go to the most recent server save
-- of that exact score. Lower scores and upload retries cannot refresh a best.
create function public.beatfirst_studio_places(p_level integer, omit_user text, omit_round uuid)
returns table (user_id text, display_name text, score smallint, rank bigint)
language sql stable security invoker set search_path = '' as $$
  with best as (
    select distinct on (a.user_id) a.user_id, p.display_name, a.score, a.saved_at
    from public.beatfirst_studio_attempts a
    join public.beatfirst_studio_profiles p on p.user_id=a.user_id and p.listed
    where a.level_id=p_level and not a.guest_pass and (a.user_id is distinct from omit_user
      or (omit_round is not null and a.attempt_id<>omit_round))
    order by a.user_id, a.score desc, a.saved_at desc, a.attempt_id
  )
  select best.user_id, best.display_name, best.score,
    row_number() over (order by best.score desc, best.saved_at desc, best.user_id)
  from best
  order by 4
  limit 11
$$;

create or replace function public.beatfirst_studio_top_ten(p_level_id integer)
returns table (user_id text, display_name text, score smallint, rank bigint)
language sql stable security invoker set search_path = '' as $$
  select * from public.beatfirst_studio_places(p_level_id,null,null) order by rank limit 10
$$;

-- Private, bounded inbox. Only the most recent displacement per level matters.
create table public.beatfirst_studio_ties (
  user_id text not null,
  level_id smallint not null check(level_id between 1 and 24),
  notice_id uuid not null default gen_random_uuid(),
  score smallint not null check(score between 0 and 100),
  prior_rank smallint not null check(prior_rank between 1 and 10),
  created_at timestamptz not null default clock_timestamp(),
  primary key(user_id,level_id)
);
alter table public.beatfirst_studio_ties enable row level security;
revoke all on public.beatfirst_studio_ties from public, anon, authenticated, service_role;
grant select,insert,update,delete on public.beatfirst_studio_ties to service_role;

create function public.beatfirst_studio_record_ties()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  levels integer[];
  lvl integer;
  omitted uuid;
begin
  if tg_table_name='beatfirst_studio_profiles' then
    if tg_op='UPDATE' and old.listed=new.listed then return new; end if;
    if not new.listed then
      delete from public.beatfirst_studio_ties where user_id=new.user_id;
      return new;
    end if;
    select array_agg(distinct level_id::integer order by level_id::integer) into levels
      from public.beatfirst_studio_attempts where user_id=new.user_id;
    if levels is null then return new; end if;
  else
    if new.guest_pass then return new; end if;
    if not exists (select from public.beatfirst_studio_profiles where user_id=new.user_id and listed)
      then return new; end if;
    levels:=array[new.level_id];
    omitted:=new.attempt_id;
  end if;
  foreach lvl in array levels loop
    perform pg_advisory_xact_lock(281073,lvl);
    -- Compare standings with and without just this play (or newly listed player).
    -- Include #11 internally so a displaced #10 can be notified privately.
    with previous as (
      select * from public.beatfirst_studio_places(lvl,new.user_id,omitted)
    ), current_board as (
      select * from public.beatfirst_studio_places(lvl,null,null)
    ), moved as (
      select prev.user_id,prev.score,prev.rank
      from previous prev
      join current_board curr on curr.user_id=prev.user_id and curr.rank=prev.rank+1
      join current_board winner on winner.user_id=new.user_id and winner.rank<curr.rank
        and winner.score=prev.score
      where prev.rank<=10
    )
    insert into public.beatfirst_studio_ties(user_id,level_id,score,prior_rank)
      select user_id,lvl,score,rank from moved
      on conflict(user_id,level_id) do update set
        notice_id=excluded.notice_id, score=excluded.score,
        prior_rank=excluded.prior_rank, created_at=excluded.created_at;
    -- Remove outdated messages after a player wins back a place or improves.
    delete from public.beatfirst_studio_ties t where t.level_id=lvl and t.user_id=new.user_id
      and exists(select from public.beatfirst_studio_top_ten(lvl) b
        where b.user_id=t.user_id and (b.rank<=t.prior_rank or b.score>t.score));
  end loop;
  return new;
end
$$;

revoke all on function public.beatfirst_studio_places(integer,text,uuid),
  public.beatfirst_studio_record_ties(), public.beatfirst_studio_top_ten(integer)
  from public,anon,authenticated;
grant execute on function public.beatfirst_studio_places(integer,text,uuid),
  public.beatfirst_studio_record_ties(), public.beatfirst_studio_top_ten(integer) to service_role;

create trigger beatfirst_studio_after_round after insert on public.beatfirst_studio_attempts
  for each row execute function public.beatfirst_studio_record_ties();
create trigger beatfirst_studio_after_listing after insert or update of listed on public.beatfirst_studio_profiles
  for each row execute function public.beatfirst_studio_record_ties();
