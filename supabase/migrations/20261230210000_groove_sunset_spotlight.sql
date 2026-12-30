-- A single server clock for the three Sunset Stage performances in each hour.
-- The active board and the existing session/ticket/scoring checks stay intact.
alter table public.groove_studio_top
 add column stage_beats real[],
 add column stage_placement bigint;

-- Keep the seven-argument function for read/start and older clients. Its row
-- lock lives through this call. On a tie it issues a new placement, so a
-- legacy replay can never accidentally borrow an earlier run's beat accents.
create function public.groove_studio_board(
 who text, device text, op text, lvl int, ticket uuid, points int, duration_ms int, replay real[]
) returns jsonb language plpgsql security invoker set search_path=public as $$
declare result jsonb;
begin
 if op is distinct from 'finish' or replay is null or cardinality(replay)>128 or array_ndims(replay)>1
    or exists(select from unnest(replay) t where t is null or t not between -0.401 and 32.401)
 then return null; end if;
 result:=groove_studio_board(who,device,op,lvl,ticket,points,duration_ms);
 if result is not null then
  update groove_studio_top set stage_beats=replay,stage_placement=placement
   where actor=who and lesson=lvl and score=points;
 end if;
 return result;
end $$;

-- Same case/space-insensitive label de-duplication and tie breakers as Top 10.
-- A legacy, unowned score can dance but never grants a stranger credit.
create view public.groove_stage_board with (security_invoker=true) as
 select *,row_number() over(partition by lesson order by score desc,finished desc,placement desc) as place
 from (
  select distinct on (b.lesson,lower(replace(coalesce(n.nickname,b.nickname),' ','')))
   b.actor,b.placement,b.lesson,b.score,b.finished,coalesce(n.nickname,b.nickname) as dancer,b.outfit,
   case when b.stage_placement=b.placement then b.stage_beats end as taps
  from public.groove_studio_top b left join public.groove_names n using(actor)
  order by b.lesson,lower(replace(coalesce(n.nickname,b.nickname),' ','')),b.score desc,b.finished desc,b.placement desc
 ) ranked;

create table public.groove_stage_clock (
 singleton boolean primary key default true check(singleton),
 slot bigint not null,
 bill jsonb not null default '[]' check(jsonb_typeof(bill)='array')
);
create table public.groove_stage_credits (
 actor text primary key, nickname text not null,
 shows bigint not null check(shows>0)
);
create index groove_stage_stars on public.groove_stage_credits(shows desc,actor);
alter table public.groove_stage_clock enable row level security;
alter table public.groove_stage_credits enable row level security;
revoke all on public.groove_stage_clock,public.groove_stage_credits,public.groove_stage_board from public,anon,authenticated;
grant select on public.groove_stage_board to service_role;
grant select,update on public.groove_stage_clock to service_role;
grant select,insert,update on public.groove_stage_credits to service_role;

insert into public.groove_stage_clock(slot) values(floor(extract(epoch from clock_timestamp())/3600)::bigint-1);

-- Iterate through all nine studios, then the next lesson of each. Epoch
-- hours keep every region on one schedule, including across DST changes.
create function public.groove_stage_level(h bigint) returns integer
 language sql immutable strict parallel safe security invoker set search_path=public as $$
 select ((h%9)*4+(h/9)%4)::integer
$$;

-- Internally keep the actor only to personalize "me" and award credit.
create function public.groove_stage_cast(lvl int) returns jsonb
 language sql stable security invoker set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('name',dancer,'style',outfit,'score',score,
    'actor',actor,'taps',taps) order by place),'[]'::jsonb)
 from groove_stage_board where lesson=lvl and place<=3
$$;

-- No cron or spectator required. Before a leaderboard/name change, settle
-- every elapsed hour with the previous lineup. The first spectator after
-- a quiet period also advances the clock. A singleton lock prevents duplicate
-- credits if concurrent viewers arrive at a boundary. No writes on replays.
create function public.groove_stage_roll() returns void
 language plpgsql security invoker set search_path=public as $$
declare h bigint:=floor(extract(epoch from clock_timestamp())/3600)::bigint; previous bigint;
begin
 if exists(select from groove_stage_clock where singleton and slot>=h) then return; end if;
 select slot into strict previous from groove_stage_clock where singleton for update;
 if previous>=h then return; end if;

 -- Even a long absence costs at most one pass over the 36-lesson rotation.
 with due as (
  select groove_stage_level(t) as lesson,1+(h-t)/36 as times
  from generate_series(previous+1,least(previous+36,h)) t
 )
 insert into groove_stage_credits as c(actor,nickname,shows)
 select actor,max(dancer),sum(times)::bigint
 from due join groove_stage_board using(lesson)
 where place<=3 and actor is not null
 group by actor
 on conflict(actor) do update set shows=c.shows+excluded.shows,nickname=excluded.nickname;

 update groove_stage_clock set slot=h,bill=groove_stage_cast(groove_stage_level(h)) where singleton;
end $$;

create function public.groove_stage_before_change() returns trigger
 language plpgsql security invoker set search_path=public as $$
begin
 perform groove_stage_roll();
 return null;
end $$;
create trigger groove_freeze_stage_scores before insert or update of placement,score,finished,nickname,outfit or delete
 on public.groove_studio_top for each statement execute function public.groove_stage_before_change();
create trigger groove_freeze_stage_names before insert or update of nickname or delete
 on public.groove_names for each statement execute function public.groove_stage_before_change();

-- Explicit public projection: no actor keys, private identity, timestamps of
-- game play, or database identifiers are present on the wire.
create function public.groove_stage_card(h bigint, bill jsonb, who text) returns jsonb
 language sql stable security invoker set search_path=public as $$
 select jsonb_build_object(
  'hour',h*3600000,'level',groove_stage_level(h),
  'best',(select score from groove_stage_board where lesson=groove_stage_level(h) and actor=who and place<=10),
  'cutoff',bill->2->'score',
  'roster',coalesce(jsonb_agg(jsonb_build_object('name',d->'name','style',d->'style','score',d->'score',
    'taps',d->'taps','me',coalesce(d->>'actor'=who,false),'shows',coalesce(c.shows,0)) order by ord),'[]'::jsonb)
 )
 from jsonb_array_elements(bill) with ordinality b(d,ord)
 left join groove_stage_credits c on c.actor=d->>'actor'
$$;

create function public.groove_spotlight(who text) returns jsonb
 language plpgsql security invoker set search_path=public as $$
declare
 h bigint; frozen jsonb; upcoming jsonb; next_slot bigint; stars jsonb;
begin
 if who is null or who !~ '^(guest:)?[0-9a-f]{64}$' then return null; end if;
 perform groove_stage_roll();
 select slot,bill into strict h,frozen from groove_stage_clock where singleton;
 upcoming:=groove_stage_cast(groove_stage_level(h+1));

 select min(t) into next_slot from generate_series(h+1,h+36) t
  join groove_stage_board b on b.lesson=groove_stage_level(t)
  where b.actor=who and b.place<=3;

 -- Keep reused guest names distinct by identity in the private ledger,
 -- displaying only the best account for a duplicate label.
 with best as (
  select distinct on (lower(replace(coalesce(n.nickname,c.nickname),' ','')))
   coalesce(n.nickname,c.nickname) as dancer,c.shows
  from groove_stage_credits c left join groove_names n using(actor)
  order by lower(replace(coalesce(n.nickname,c.nickname),' ','')),c.shows desc,c.actor
 ), leaders as (select * from best order by shows desc,dancer limit 10)
 select coalesce(jsonb_agg(jsonb_build_object('name',dancer,'shows',shows) order by shows desc,dancer),'[]'::jsonb)
 into stars from leaders;

 return jsonb_build_object(
  'now',floor(extract(epoch from clock_timestamp())*1000)::bigint,
  'current',groove_stage_card(h,frozen,who),
  'next',groove_stage_card(h+1,upcoming,who),
  'mine',jsonb_build_object('shows',coalesce((select shows from groove_stage_credits where actor=who),0),
    'nextHour',next_slot*3600000,'nextLevel',groove_stage_level(next_slot)),
  'leaders',stars
 );
end $$;

revoke all on function public.groove_studio_board(text,text,text,int,uuid,int,int,real[]),
 public.groove_stage_level(bigint),public.groove_stage_cast(int),public.groove_stage_roll(),
 public.groove_stage_before_change(),public.groove_stage_card(bigint,jsonb,text),public.groove_spotlight(text)
 from public,anon,authenticated;
grant execute on function public.groove_studio_board(text,text,text,int,uuid,int,int,real[]),
 public.groove_stage_level(bigint),public.groove_stage_cast(int),public.groove_stage_roll(),
 public.groove_stage_before_change(),public.groove_stage_card(bigint,jsonb,text),public.groove_spotlight(text)
 to service_role;
