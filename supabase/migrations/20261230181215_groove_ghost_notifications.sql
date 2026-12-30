-- Private inbox. Only the latest challenge per pair needs a card. A new
-- recording receives a new notice ID so a stale dismissal cannot hide it.
create table public.groove_ghost_alerts (
 recipient text not null,
 challenger text not null,
 id uuid not null default gen_random_uuid(),
 recording uuid not null,
 score smallint not null check (score between 1 and 100),
 target smallint not null check (target >= 0 and target < score),
 won_at timestamptz not null default clock_timestamp(),
 primary key (recipient, challenger),
 check (recipient <> challenger and recipient not like 'guest:%')
);
create index groove_ghost_inbox on public.groove_ghost_alerts (recipient, won_at desc, id desc);
alter table public.groove_ghost_alerts enable row level security;
revoke all on public.groove_ghost_alerts from public, anon, authenticated;
grant select, insert, update, delete on public.groove_ghost_alerts to service_role;

-- Snapshot the owner at the start. A new shared run can replace the original
-- before the challenger finishes. Never send account keys back in the chart.
alter table public.groove_career_runs add column ghost_owner text;

create or replace function public.groove_career(who text,device text,op text,payload jsonb)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare
 visitor boolean:=who like 'guest:%';
 rival_owner text; notices jsonb;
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
 if device is null or device='' or op is null or op not in ('peers','read','begin','get','finish','import','remove','ghostCheck','dismissAlert') then return null; end if;
 perform pg_advisory_xact_lock(hashtextextended(who,123));
 if not visitor and not exists(select 1 from groove_active where actor=who and sid=device) then return null; end if;
 if visitor and exists(select 1 from groove_career_imports where guest_key=who) then return null; end if;
 if op in ('ghostCheck','dismissAlert') then
  if visitor then return null; end if;
  if op='ghostCheck' then
   return jsonb_build_object('latest',(select id from groove_ghost_alerts where recipient=who
    order by won_at desc,id desc limit 1));
  end if;
  delete from groove_ghost_alerts where recipient=who and id=(payload->>'alertId')::uuid;
 end if;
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
   if payload->>'kind'='ghost' and payload->>'ghostId' not in ('practice-nova','practice-rio') then
    select g.actor into rival_owner from groove_ghosts g
     where g.recording=(payload->>'ghostId')::uuid and g.performance->>'score'=payload->>'target';
    if not found then return null; end if;
   end if;
   delete from groove_career_runs where started < clock_timestamp()-interval '5 minutes';
   insert into groove_career_runs(actor,sid,ticket,started,run,mission_lesson,ghost_owner)
    values(who,device,ticket_id,clock_timestamp(),payload-'progress'-'lessonCount',goal,rival_owner)
    on conflict(actor) do update set sid=excluded.sid,ticket=excluded.ticket,started=excluded.started,
     run=excluded.run,mission_lesson=excluded.mission_lesson,ghost_owner=excluded.ghost_owner;
   return jsonb_build_object('ticket',ticket_id);
  end if;
  select run,case when (started at time zone 'America/Los_Angeles')::date=today
    then coalesce(mission_lesson,goal) else goal end,ghost_owner
   into entry,goal,rival_owner from groove_career_runs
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

   -- Only a consumed ticket with a strictly higher server score can notify
   -- a different dancer. No matching owner exists for daily practice rounds.
   if kind='ghost' and rival_owner<>who and pts>(entry->>'target')::int then
    insert into groove_ghost_alerts as prev(recipient,challenger,recording,score,target)
     values(rival_owner,who,(entry->>'ghostId')::uuid,pts,(entry->>'target')::int)
    on conflict (recipient,challenger) do update set id=excluded.id,recording=excluded.recording,
     score=excluded.score,target=excluded.target,won_at=excluded.won_at
    where prev.recording<>excluded.recording or prev.score<excluded.score;
   end if;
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
 -- Resolve the winner's CURRENT public ghost, if any. Never turn on
 -- sharing, keep a withdrawn replay, or expose a private account identifier.
 -- Include challengers outside the public recent eight in the playable set.
 with inbox as (
  select a.*,case when a.challenger like 'guest:%' then 'Guest' else coalesce(n.nickname,'Dancer') end as name,
   g.recording as reply
  from (select * from groove_ghost_alerts where recipient=who order by won_at desc,id desc limit 8) a
  left join groove_names n on n.actor=a.challenger
  left join groove_ghosts g on g.actor=n.actor
 ), playable as (
  (select recording from groove_ghosts where actor=who)
  union
  (select recording from groove_ghosts where actor<>who order by finished desc limit 8)
  union
  select reply from inbox where reply is not null
 )
 select (select jsonb_agg(jsonb_build_object('id',id,'nickname',name,'score',score,'target',target,'ghostId',reply)
   order by won_at desc,id desc) from inbox),
  jsonb_agg(g.performance || jsonb_build_object('id',g.recording,'nickname',n.nickname,'own',g.actor=who)
  order by (g.actor=who) desc,g.finished desc) into notices,archive
 from playable p join groove_ghosts g using(recording) join groove_names n using(actor);
 return jsonb_build_object('day',today,'resetAt',(today+1)::timestamp at time zone 'America/Los_Angeles',
  'xp',total_xp,'coins',total_coins,'missions',tasks,'completed',done_ids,
  'ghostAlerts',coalesce(notices,'[]'::jsonb),
  'bonus',100,'bonusEarned',bits=7,'ghosts',coalesce(archive,'[]'::jsonb));
exception when invalid_text_representation or numeric_value_out_of_range then
 return null;
end $$;
revoke all on function public.groove_career(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.groove_career(text,text,text,jsonb) to service_role;
