create table public.groove_crew_attempts(
 player text not null, day date not null, crew int check(crew between 0 and 5),
 score int not null check(score in (99,100)), primary key(player,day,crew)
);
alter table public.groove_crew_attempts enable row level security;
revoke all on public.groove_crew_attempts from public,anon,authenticated;
grant select,insert on public.groove_crew_attempts to service_role;

create function public.groove_legends(who text,device text,crew_no int,expected text,rev int)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare
 utc_now timestamp:=now() at time zone 'UTC';
 hour_key text:=to_char(utc_now,'YYYYMMDDHH24');
 minute_no int:=extract(minute from utc_now);
 first_change int:=15+get_byte(decode(md5(hour_key),'hex'),0)%10;
 second_change int:=35+get_byte(decode(md5(hour_key),'hex'),1)%10;
 idx int:=case when minute_no<first_change then 1 when minute_no<second_change then 3 else 5 end;
 rotation int[]; used int[]; guest boolean:=who like 'guest:%';
 saved jsonb; power int; current_rev int; stamp bigint:=floor(extract(epoch from now())*1000);
 result jsonb; rival int;
begin
 perform pg_advisory_xact_lock(hashtextextended(who,123));
 if not guest and not exists(select from groove_active where actor=who and sid=device) then return '{"paused":true}'; end if;
 select array_agg(i order by md5(hour_key||':'||i)) into rotation from generate_series(0,5) i;
 rotation:=rotation[idx:idx+1];
 select coalesce(array_agg(crew),'{}') into used from groove_crew_attempts where player=who and day=utc_now::date;
 result:=jsonb_build_object('day',utc_now::date,'active',rotation,'used',used,
  'seconds',60*(case idx when 1 then first_change when 3 then second_change else 60 end-minute_no)-floor(extract(second from utc_now)));
 if crew_no is null then return result; end if;
 if expected is distinct from utc_now::date::text or not crew_no=any(rotation) then return result||'{"reason":"left"}'::jsonb; end if;
 if crew_no=any(used) then return result||'{"reason":"used"}'::jsonb; end if;
 if guest then power:=rev;
 else
  select revision,state into current_rev,saved from groove_preview_saves where player_id=who for update;
  if current_rev is null or current_rev is distinct from rev then return result||'{"reason":"reload"}'::jsonb; end if;
  power:=least(100,coalesce((saved#>>'{energy,value}')::int,100)+greatest(0,stamp-coalesce((saved#>>'{energy,at}')::bigint,stamp))/6000);
 end if;
 if power is null or power not between 30 and 100 then return result||'{"reason":"rest"}'::jsonb; end if;
 rival:=case when random()<.5 then 99 else 100 end;
 insert into groove_crew_attempts values(who,utc_now::date,crew_no,rival);
 if not guest then
  update groove_preview_saves set revision=revision+1,updated_at=now(),
   state=jsonb_set(state,'{energy}',jsonb_build_object('value',power-30,'at',stamp,'meal',coalesce((saved#>>'{energy,meal}')::bigint,0)))
   where player_id=who returning revision,state into current_rev,saved;
 end if;
 return result||jsonb_build_object('score',rival,'used',array_append(used,crew_no),'revision',current_rev,'energy',saved->'energy');
end $$;
revoke all on function public.groove_legends(text,text,int,text,int) from public,anon,authenticated;
grant execute on function public.groove_legends(text,text,int,text,int) to service_role;
