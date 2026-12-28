-- One active attempt per player. Only keep the ten displayed scores in each room.
create unlogged table public.groove_studio_runs (
 actor text primary key, sid text not null, attempt uuid not null,
 lesson int not null check (lesson between 0 and 23),
 started timestamptz not null default clock_timestamp()
);
create index groove_runs_expiry on public.groove_studio_runs(started);
create table public.groove_studio_top (
 placement bigint generated always as identity primary key,
 studio int not null check (studio between 0 and 5),
 lesson int not null check (lesson / 4 = studio and lesson between 0 and 23),
 score int not null check (score between 0 and 100),
 nickname text not null, outfit jsonb not null, finished timestamptz not null default clock_timestamp()
);
alter table public.groove_studio_runs enable row level security;
alter table public.groove_studio_top enable row level security;
revoke all on public.groove_studio_top,public.groove_studio_runs from public,anon,authenticated;
grant select,insert,update,delete on public.groove_studio_top,public.groove_studio_runs to service_role;

create function public.groove_studio_board(who text, device text, op text, lvl int, ticket uuid, points int, duration_ms int)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare room int:=lvl/4; nm text; look jsonb; result jsonb;
begin
 if lvl is null or lvl not between 0 and 23 or op not in ('read','start','finish') then return null; end if;
 if op in ('start','finish') then
  if ticket is null then return null; end if;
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
    on conflict(actor) do update set sid=device,lesson=lvl,attempt=ticket,started=clock_timestamp();
   return 'true'::jsonb;
  end if;
  if points is null or points not between 0 and 100 or duration_ms is null or duration_ms<1 then return null; end if;
  delete from groove_studio_runs where actor=who and sid=device and attempt=ticket and lesson=lvl
   and started between clock_timestamp()-interval '4 minutes' and clock_timestamp()-duration_ms*interval '1 millisecond';
  if not found then return null; end if;
  perform pg_advisory_xact_lock(781970,room);
  insert into groove_studio_top(studio,lesson,score,nickname,outfit) values(room,lvl,points,nm,coalesce(look,'{}'));
  delete from groove_studio_top where placement in (select placement from groove_studio_top where studio=room
    order by score desc,finished desc,placement desc offset 10);
 end if;
 select jsonb_agg(jsonb_build_object('level',lesson+1,'name',nickname,'style',outfit,'score',score)
    order by score desc,finished desc,placement desc) into result from groove_studio_top where studio=room;
 return coalesce(result,'[]'::jsonb);
end $$;
revoke all on function public.groove_studio_board(text,text,text,int,uuid,int,int) from public,anon,authenticated;
grant execute on function public.groove_studio_board(text,text,text,int,uuid,int,int) to service_role;
