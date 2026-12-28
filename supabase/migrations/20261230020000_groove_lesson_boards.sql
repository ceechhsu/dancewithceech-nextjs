-- One personal best per lesson. Old score snapshots do not carry a player ID.
-- Keep those unclaimed instead of attributing them to a recycled dancer name.
alter table public.groove_studio_top add column actor text;
create unique index groove_lesson_dancer on public.groove_studio_top(lesson,actor);
create index groove_lesson_order on public.groove_studio_top(lesson,score desc,finished desc,placement desc);
grant update on public.groove_studio_top to service_role;

create or replace function public.groove_studio_board(who text, device text, op text, lvl int, ticket uuid, points int, duration_ms int)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare nm text; look jsonb; result jsonb; keep_ids bigint[];
begin
 if lvl is null or lvl not between 0 and 23 or op is null or op not in ('read','start','finish') then return null; end if;
 if op in ('start','finish') then
  if ticket is null or device is null or device='' or who is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(who,123));
  if who like 'guest:%' then
   select nickname,outfit into nm,look from groove_guests where actor=who;
  else
   select n.nickname,s.state->'style' into nm,look from groove_active a join groove_names n using(actor)
    left join groove_preview_saves s on s.player_id=a.actor where a.actor=who and a.sid=device;
  end if;
  if nm is null then return null; end if;
  if op='start' then
   delete from groove_studio_runs where started<clock_timestamp()-interval '4 minutes';
   insert into groove_studio_runs(actor,sid,lesson,attempt) values(who,device,lvl,ticket)
    on conflict(actor) do update set sid=excluded.sid,lesson=lvl,attempt=ticket,started=clock_timestamp();
   return 'true'::jsonb;
  end if;
  if points is null or points not between 0 and 100 or duration_ms is null or duration_ms<1 then return null; end if;
  delete from groove_studio_runs where actor=who and sid=device and attempt=ticket and lesson=lvl
   and started between clock_timestamp()-interval '4 minutes' and clock_timestamp()-duration_ms*interval '1 millisecond';
  if not found then return null; end if;
  perform pg_advisory_xact_lock(781970,lvl);
  -- A tie renews the finish time and portrait. A worse run never bumps the best.
  insert into groove_studio_top as best(studio,lesson,score,nickname,outfit,actor,finished)
   values(lvl/4,lvl,points,nm,coalesce(look,'{}'),who,clock_timestamp())
   on conflict(lesson,actor) do update set score=excluded.score, nickname=excluded.nickname,
    outfit=excluded.outfit,finished=excluded.finished,placement=default
    where excluded.score>=best.score;
 end if;

 -- Old snapshots and guest names can collide. Resolve current account names
 -- before selecting ten distinct labels. No account or tab ID leaves the RPC.
 with best as (
  select distinct on (lower(replace(coalesce(n.nickname,b.nickname),' ','')))
   b.placement,b.score,b.outfit,b.finished,coalesce(n.nickname,b.nickname) as display_name
  from groove_studio_top b left join groove_names n on n.actor=b.actor
  where b.lesson=lvl
  order by lower(replace(coalesce(n.nickname,b.nickname),' ','')),b.score desc,b.finished desc,b.placement desc
 ), leaders as (
  select * from best order by score desc,finished desc,placement desc limit 10
 )
 select coalesce(jsonb_agg(jsonb_build_object('level',lvl+1,'name',display_name,'style',outfit,'score',score)
    order by score desc,finished desc,placement desc),'[]'::jsonb),array_agg(placement)
    into result,keep_ids from leaders;
 if op='finish' and cardinality(keep_ids)=10 then
  delete from groove_studio_top where lesson=lvl and not (placement=any(keep_ids));
 end if;
 return result;
end $$;
revoke all on function public.groove_studio_board(text,text,text,int,uuid,int,int) from public,anon,authenticated;
grant execute on function public.groove_studio_board(text,text,text,int,uuid,int,int) to service_role;
