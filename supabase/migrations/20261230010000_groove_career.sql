-- Daily progress is separate from the avatar save so an old revision cannot
-- erase XP or re-award coins. The three low bits represent the three tasks.
create table public.groove_career_days (
 actor text not null, played date not null, xp integer not null check (xp >= 0),
 completed integer not null check (completed between 0 and 7),
 coins integer generated always as (
  (completed & 1) * 25 + ((completed >> 1) & 1) * 50 +
  ((completed >> 2) & 1) * 75 + case when completed = 7 then 100 else 0 end
 ) stored,
 primary key(actor, played)
);
create index groove_career_guest_age on public.groove_career_days(played) where actor like 'guest:%';
create table public.groove_career_imports (
 guest_key text primary key check(guest_key like 'guest:%'),
 recipient text not null check(recipient not like 'guest:%')
);
create unlogged table public.groove_career_runs (
 actor text primary key, sid text not null, ticket uuid not null,
 started timestamptz not null, run jsonb not null
);
create index groove_career_run_expiry on public.groove_career_runs(started);
-- A recording is a tap chart plus an avatar snapshot, never recorded audio.
create table public.groove_ghosts (
 actor text primary key check(actor not like 'guest:%'),
 recording uuid unique not null, finished timestamptz not null, performance jsonb not null
);
create index groove_ghosts_recent on public.groove_ghosts(finished desc);
alter table public.groove_career_days enable row level security;
alter table public.groove_career_runs enable row level security;
alter table public.groove_career_imports enable row level security;
alter table public.groove_ghosts enable row level security;
revoke all on public.groove_career_days, public.groove_career_runs, public.groove_career_imports,
 public.groove_ghosts from public, anon, authenticated;
grant select,insert,update,delete on public.groove_career_days, public.groove_career_runs,
 public.groove_ghosts to service_role;
grant select,insert on public.groove_career_imports to service_role;

-- Same public set for everyone until midnight Pacific, including DST changes.
-- Each descriptor also carries the rules used to award that task.
create function public.groove_mission_set(d date) returns jsonb
language sql immutable strict security invoker set search_path = public as $$
 with choices as (select decode(md5('groove-missions-' || (d-date '2026-01-01')::text),'hex') as mix)
 select jsonb_build_array(
  case get_byte(mix,0)%3
   when 0 then '{"id":"lesson","text":"Finish a studio lesson","kind":"lesson","coins":25}'::jsonb
   when 1 then '{"id":"lesson70","text":"Score 70+ in a lesson","kind":"lesson","coins":25,"min":70}'::jsonb
   else '{"id":"lesson80","text":"Score 80+ in a lesson","kind":"lesson","coins":25,"min":80}'::jsonb
  end,
  case get_byte(mix,1)%3
   when 0 then '{"id":"nova","text":"Defeat Nova","kind":"battle","opponent":1,"coins":50}'::jsonb
   when 1 then '{"id":"rio","text":"Defeat Rio","kind":"battle","opponent":2,"coins":50}'::jsonb
   else '{"id":"battle75","text":"Score 75+ in a battle","kind":"battle","coins":50,"min":75}'::jsonb
  end,
  case get_byte(mix,2)%3
   when 0 then '{"id":"ghost","text":"Finish a Ghost Battle","kind":"ghost","coins":75}'::jsonb
   when 1 then '{"id":"battle90","text":"Score 90+ in a battle","kind":"battle","coins":75,"min":90}'::jsonb
   else '{"id":"battle95","text":"Score 95+ in a battle","kind":"battle","coins":75,"min":95}'::jsonb
  end
 ) from choices
$$;
revoke all on function public.groove_mission_set(date) from public,anon,authenticated;
grant execute on function public.groove_mission_set(date) to service_role;

-- Server-only. The route validates charts and timing, then computes the score
-- from taps using the ticket's original chart, never the client's score.
create function public.groove_career(who text,device text,op text,payload jsonb)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare
 visitor boolean:=who like 'guest:%';
 today date;
 tasks jsonb; task jsonb; i int; bits int:=0; response jsonb; archive jsonb;
 guest_id text; claimed_by text;
 ticket_id uuid; entry jsonb; kind text; pts int; taps jsonb;
 total_xp bigint; total_coins bigint; done_ids jsonb:='[]';
begin
 if who is null or who !~ '^(guest:)?[a-f0-9]{64}$' then return null; end if;
 if op='balance' then
  return jsonb_build_object('coins',coalesce((select sum(coins) from groove_career_days where actor=who),0));
 end if;
 if device is null or device='' or op is null or op not in ('peers','read','begin','get','finish','import','remove') then return null; end if;
 perform pg_advisory_xact_lock(hashtextextended(who,123));
 if not visitor and not exists(select 1 from groove_active where actor=who and sid=device) then return null; end if;
 if visitor and exists(select 1 from groove_career_imports where guest_key=who) then return null; end if;
 if op='peers' then
  if jsonb_typeof(payload->'peers') is distinct from 'array' or jsonb_array_length(payload->'peers')>20 then return null; end if;
  select jsonb_object_agg(left(s.sid,16),
   (select coalesce(sum(xp),0) from groove_career_days where actor=s.actor))
  into response
  from groove_sessions me join groove_sessions s on s.area=me.area and s.actor<>me.actor
  where me.sid=device and (visitor or me.actor=who) and me.area<>'leave'
    and least(me.seen,s.seen)>now()-interval '6 seconds'
    and s.actor not like 'guest:%' and (payload->'peers') ? left(s.sid,16);
  return coalesce(response,'{}'::jsonb);
 end if;
 today:=(clock_timestamp() at time zone 'America/Los_Angeles')::date;
 if op in ('begin','get','finish') then
  ticket_id:=(payload->>'ticket')::uuid;
  if ticket_id is null then return null; end if;
  if op='begin' then
   if not coalesce((payload->>'durationMs')::int between 1000 and 300000 and
     payload->>'kind' in ('lesson','battle','ghost') and
     (payload->>'bars')::int in (4,8) and payload->>'mask' ~ '^[01]{8}$' and
     (payload->>'bpm')::numeric > 0,false) then return null; end if;
   delete from groove_career_runs where started < clock_timestamp()-interval '5 minutes';
   insert into groove_career_runs(actor,sid,ticket,started,run)
    values(who,device,ticket_id,clock_timestamp(),payload)
    on conflict(actor) do update set sid=excluded.sid,ticket=excluded.ticket,started=excluded.started,run=excluded.run;
   return jsonb_build_object('ticket',ticket_id);
  end if;
  select run into entry from groove_career_runs
    where actor=who and sid=device and ticket=ticket_id and started>=clock_timestamp()-interval '5 minutes';
  if not found then return null; end if;
  if op='get' then return entry; end if;
 end if;
 tasks:=groove_mission_set(today);
 if op='finish' then
  pts:=(payload->>'score')::int;
  taps:=payload->'taps';
  if pts is null or pts not between 0 and 100 or jsonb_typeof(taps) is distinct from 'array'
   or jsonb_array_length(taps)>(entry->>'bars')::int*8 then return null; end if;
  delete from groove_career_runs where actor=who and sid=device and ticket=ticket_id
    and started<=clock_timestamp()-(entry->>'durationMs')::int*interval '1 millisecond';
  if not found then return null; end if;
  if jsonb_array_length(taps)>0 then
   kind:=entry->>'kind';
   for i in 0..2 loop
    task:=tasks->i;
    if (task->>'kind'=kind or kind='ghost' and task->>'kind'='battle')
     and pts>=coalesce((task->>'min')::int,0)
     and (not (task ? 'opponent') or (task->>'opponent'=entry->>'opponent' and pts>(entry->>'target')::int)) then
     bits:=bits | (1<<i);
    end if;
   end loop;
   insert into groove_career_days as d(actor,played,xp,completed)
    values(who,today,case when pts>=90 then 20 else 10 end,bits)
    on conflict(actor,played) do update set xp=d.xp+excluded.xp,completed=d.completed | excluded.completed;

   if not visitor and kind<>'lesson' and nullif(entry->>'slug','') is not null and payload->'share'='true'::jsonb then
    insert into groove_ghosts(actor,recording,finished,performance)
    select who,gen_random_uuid(),clock_timestamp(),jsonb_build_object(
     'outfit',coalesce(s.state->'style','{}'::jsonb),'medals',coalesce(s.state->'stars','[]'::jsonb),
     'mask',entry->'mask','bars',entry->'bars','bpm',entry->'bpm','slug',entry->'slug',
     'seed',entry->'seed','score',pts,'taps',taps)
    from groove_names n left join groove_preview_saves s on s.player_id=n.actor where n.actor=who
    on conflict(actor) do update set recording=excluded.recording,finished=excluded.finished,performance=excluded.performance;
   end if;
   delete from groove_career_days where actor like 'guest:%' and played<today-60;
  end if;
 elsif op='remove' then
  if visitor then return null; end if;
  delete from groove_ghosts where actor=who;
 elsif op='import' then
  guest_id:=payload->>'guestKey';
  if visitor or guest_id is null or guest_id !~ '^guest:[a-f0-9]{64}$' then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(guest_id,123));
  select recipient into claimed_by from groove_career_imports where guest_key=guest_id;
  if found then
   if claimed_by<>who then return null; end if;
  else
   -- Replaying an import cannot mint XP. Union the missions per day, so even
   -- merging complementary sets awards the day's completion bonus exactly once.
   insert into groove_career_imports values(guest_id,who);
   delete from groove_career_runs where actor=guest_id;
   with guest_days as (delete from groove_career_days where actor=guest_id returning played,xp,completed)
   insert into groove_career_days as d(actor,played,xp,completed)
    select who,played,xp,completed from guest_days
    on conflict(actor,played) do update set xp=d.xp+excluded.xp,completed=d.completed | excluded.completed;
  end if;
 end if;
 select coalesce(sum(xp),0),coalesce(sum(coins),0),coalesce(max(completed) filter(where played=today),0)
  into total_xp,total_coins,bits from groove_career_days where actor=who;
 for i in 0..2 loop
  tasks:=jsonb_set(tasks,array[i::text,'done'],to_jsonb((bits & (1<<i))<>0));
  if (tasks->i->>'done')::boolean then done_ids:=done_ids || jsonb_build_array(tasks->i->>'id'); end if;
 end loop;
 -- Include your own latest take even on a busy day. Never return the actor,
 -- private device key, email address, or original attempt ticket.
 select jsonb_agg(g.performance || jsonb_build_object('id',g.recording,'nickname',n.nickname,'own',g.actor=who)
  order by (g.actor=who) desc,g.finished desc) into archive
 from (
  (select * from groove_ghosts where actor=who)
  union all
  (select * from groove_ghosts where actor<>who order by finished desc limit 8)
 ) g join groove_names n using(actor);
 return jsonb_build_object('day',today,'resetAt',(today+1)::timestamp at time zone 'America/Los_Angeles',
  'xp',total_xp,'coins',total_coins,'missions',tasks,'completed',done_ids,
  'bonus',100,'bonusEarned',bits=7,'ghosts',coalesce(archive,'[]'::jsonb));
exception when invalid_text_representation or numeric_value_out_of_range then
 return null;
end $$;
revoke all on function public.groove_career(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.groove_career(text,text,text,jsonb) to service_role;
