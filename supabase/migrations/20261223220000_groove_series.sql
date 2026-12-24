alter table public.groove_duels add column format_size int not null default 1 check(format_size in (1,3,5)),add column wins_a int not null default 0,add column wins_b int not null default 0,add column turn_no int not null default 1,add column previous_a int,add column previous_b int;
create function public.groove_series(token text,player text,zone text,px real,pz real,angle real,cmd text,target text,match_id uuid,pts int,series int,attempt int)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare peerrow jsonb; rival text; d groove_duels%rowtype; mine int; theirs int;
begin
 select to_jsonb(m) into peerrow from groove_meet(token,player,zone,px,pz,angle) m;
 select sid into rival from groove_sessions where left(sid,16)=peerrow->>'peer' and actor<>player;
 if cmd in ('wave','invite') then
 if rival is null or left(rival,16) is distinct from target then raise exception 'unavailable'; end if;
 if cmd='wave' then
 update groove_sessions set waved=now(),wave_to=rival where sid=token and (waved is null or waved<now()-interval '2 seconds');
 else
 perform pg_advisory_xact_lock(781958);
 delete from groove_duels where expires<now();
 if not exists(select 1 from groove_duels where phase in ('invite','play') and (token in (a,b) or rival in (a,b))) then
 insert into groove_duels(a,b,format_size) values(token,rival,series);
 end if;
 end if;
 end if;
 if cmd='accept' then update groove_duels set phase='play',expires=now()+interval '3 minutes' where id=match_id and b=token and phase='invite' and expires>now();
 elsif cmd='cancel' then update groove_duels set phase='closed',expires=now()+interval '12 seconds' where id=match_id and token in (a,b) and phase in ('invite','play');
 elsif cmd='score' and pts between 0 and 100 then
 update groove_duels set sa=case when a=token then coalesce(sa,pts) else sa end,sb=case when b=token then coalesce(sb,pts) else sb end where id=match_id and token in (a,b) and phase='play' and turn_no=attempt and expires>now();
 update groove_duels set
 wins_a=wins_a+(sa>sb)::int,wins_b=wins_b+(sb>sa)::int,
 previous_a=sa,previous_b=sb,sa=null,sb=null,turn_no=turn_no+1,
 seed=(seed+1+23*floor(random()*99999)::int)%100000000,
 phase=case when greatest(wins_a+(sa>sb)::int,wins_b+(sb>sa)::int)>format_size/2 then 'done' else 'play' end,
 expires=now()+interval '3 minutes'
 where id=match_id and token in (a,b) and phase='play' and turn_no=attempt and expires>now() and sa is not null and sb is not null;
 end if;
 select * into d from groove_duels where token in (a,b) and expires>now() order by (phase in ('invite','play')) desc, expires desc limit 1;
 mine=case when token=d.a then d.sa else d.sb end;
 theirs=case when token=d.a then d.sb else d.sa end;
 return jsonb_build_object('peer',peerrow,'wave',(select waved from groove_sessions where sid=rival and wave_to=token and waved>now()-interval '4 seconds'),
 'duel',case when d.id is not null then jsonb_build_object('id',d.id,'phase',d.phase,'sender',token=d.a,'seed',d.seed,'mine',mine,'format',d.format_size,'attempt',d.turn_no,
 'wins',case when token=d.a then d.wins_a else d.wins_b end,
 'losses',case when token=d.a then d.wins_b else d.wins_a end,
 'last',case when token=d.a then d.previous_a else d.previous_b end,
 'otherLast',case when token=d.a then d.previous_b else d.previous_a end) end);
end $$;
revoke all on function public.groove_series(text,text,text,real,real,real,text,text,uuid,int,int,int) from public,anon,authenticated;
grant execute on function public.groove_series(text,text,text,real,real,real,text,text,uuid,int,int,int) to service_role;
