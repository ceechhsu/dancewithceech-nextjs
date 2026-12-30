-- Keep the three existing reward bits and wallet amounts. A lesson can move
-- the save forward before its result reaches the career service, so snapshot
-- the objective on the attempt and remember the one actually earned that day.
alter table public.groove_career_runs add column mission_lesson smallint check (mission_lesson between 0 and 35);
alter table public.groove_career_days add column mission_lesson smallint check (mission_lesson between 0 and 35);

create function public.groove_mission_level(d date,progress jsonb,levels integer) returns integer
language sql immutable strict security invoker set search_path=public as $$
 with available as (
  select n,coalesce(progress->'passes','[]') @> jsonb_build_array(n) as passed,
   coalesce(progress->'stars','[]') @> jsonb_build_array(n) as perfect
  from generate_series(0,levels-1) as s(n)
 ), pool as (
  select min(n) filter(where not passed) as frontier,
   coalesce(array_agg(n order by n) filter(where not perfect),array_agg(n order by n)) as replays
  from available
 )
 -- Passing is sequential. On old saves with gaps, later missing levels are locked.
 select coalesce(frontier,replays[1+mod(d-date '2000-01-01',cardinality(replays))]) from pool
$$;

create function public.groove_mission_set(d date,lvl integer) returns jsonb
language plpgsql immutable strict security invoker set search_path=public as $$
declare
 -- One visit per rival before the rotation repeats. ID 3 belongs to multiplayer.
 roster constant jsonb:='[
  {"id":"nova","opponent":1,"name":"Nova"},
  {"id":"rio","opponent":2,"name":"Rio"},
  {"id":"backpack","opponent":4,"name":"Backpack Kid"},
  {"id":"dead-fool","opponent":5,"name":"Dead Fool"}
 ]';
 day_no integer:=d-date '2026-01-01';
 size integer:=jsonb_array_length(roster);
 rival jsonb:=roster->mod(mod(day_no,size)+size,size);
 minimum integer:=coalesce((array[70,75,80,80,85,85,90,90])[lvl+1],95);
begin
 return jsonb_build_array(
  jsonb_build_object('id','lesson','kind','lesson','level',lvl,'min',minimum,'coins',25,
   'text','Pass Level '||(lvl+1)||' · '||minimum||'+'),
  (rival-'name')||jsonb_build_object('kind','battle','coins',50,'text','Defeat '||(rival->>'name')),
  case when mod(day_no,2)=0 then
   '{"id":"ghost","text":"Finish a Ghost Battle","kind":"ghost","coins":75}'::jsonb
  else
   '{"id":"perfect","text":"Score 100 in any studio lesson","kind":"lesson","min":100,"coins":75}'::jsonb
  end
 );
end $$;
create or replace function public.groove_mission_set(d date) returns jsonb
language sql immutable strict security invoker set search_path=public as $$
 select groove_mission_set(d,0)
$$;
revoke all on function public.groove_mission_set(date,integer),public.groove_mission_level(date,jsonb,integer) from public,anon,authenticated;
grant execute on function public.groove_mission_set(date,integer),public.groove_mission_level(date,jsonb,integer) to service_role;

-- Server-only. The route validates charts and timing, then computes the score
-- from taps using the ticket's original chart, never the client's score.
create or replace function public.groove_career(who text,device text,op text,payload jsonb)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare
 visitor boolean:=who like 'guest:%';
 today date; goal integer; earned integer; progress jsonb;
 levels integer:=case when payload->>'lessonCount'='24' then 24 else 36 end;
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
 -- Guest saves live on the device. A signed-in target always comes from the
 -- account save, even if a client supplies a different progress object.
 if op not in ('get','begin') or (op='begin' and payload->>'kind'='lesson') then
  if visitor then progress:=payload->'progress';
  else select state into progress from groove_preview_saves where player_id=who;
  end if;
  goal:=groove_mission_level(today,coalesce(progress,'{}'),levels);
 end if;
 if op in ('begin','get','finish') then
  ticket_id:=(payload->>'ticket')::uuid;
  if ticket_id is null then return null; end if;
  if op='begin' then
   if not coalesce((payload->>'durationMs')::int between 1000 and 300000 and
     payload->>'kind' in ('lesson','battle','ghost') and
     (payload->>'bars')::int in (4,8) and payload->>'mask' ~ '^[01]{8}$' and
     (payload->>'bpm')::numeric > 0,false) then return null; end if;
   delete from groove_career_runs where started < clock_timestamp()-interval '5 minutes';
   insert into groove_career_runs(actor,sid,ticket,started,run,mission_lesson)
    values(who,device,ticket_id,clock_timestamp(),payload-'progress'-'lessonCount',goal)
    on conflict(actor) do update set sid=excluded.sid,ticket=excluded.ticket,started=excluded.started,
     run=excluded.run,mission_lesson=excluded.mission_lesson;
   return jsonb_build_object('ticket',ticket_id);
  end if;
  select run,case when (started at time zone 'America/Los_Angeles')::date=today
    then coalesce(mission_lesson,goal) else goal end
   into entry,goal from groove_career_runs
    where actor=who and sid=device and ticket=ticket_id and started>=clock_timestamp()-interval '5 minutes';
  if not found then return null; end if;
  if op='get' then return entry; end if;
 end if;
 tasks:=groove_mission_set(today,goal);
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
    if task->>'kind'=kind
     and (not (task ? 'level') or task->>'level'=entry->>'level')
     and pts>=coalesce((task->>'min')::int,0)
     and (not (task ? 'opponent') or (task->>'opponent'=entry->>'opponent' and pts>(entry->>'target')::int)) then
     bits:=bits | (1<<i);
    end if;
   end loop;
   insert into groove_career_days as d(actor,played,xp,completed,mission_lesson)
    values(who,today,case when pts>=90 then 20 else 10 end,bits,case when (bits & 1)=1 then goal end)
    on conflict(actor,played) do update set xp=d.xp+excluded.xp,completed=d.completed | excluded.completed,
     mission_lesson=coalesce(d.mission_lesson,excluded.mission_lesson);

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
   with guest_days as (delete from groove_career_days where actor=guest_id returning played,xp,completed,mission_lesson)
   insert into groove_career_days as d(actor,played,xp,completed,mission_lesson)
    select who,played,xp,completed,mission_lesson from guest_days
    on conflict(actor,played) do update set xp=d.xp+excluded.xp,completed=d.completed | excluded.completed,
     mission_lesson=coalesce(d.mission_lesson,excluded.mission_lesson);
  end if;
 end if;
 select coalesce(sum(xp),0),coalesce(sum(coins),0),coalesce(max(completed) filter(where played=today),0),
  max(mission_lesson) filter(where played=today)
  into total_xp,total_coins,bits,earned from groove_career_days where actor=who;
 if earned is not null then tasks:=groove_mission_set(today,earned); end if;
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
