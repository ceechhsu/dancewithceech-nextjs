create or replace function public.groove_series(token text,player text,zone text,px real,pz real,angle real,cmd text,target text,match_id uuid,pts int,series int,attempt int,bars int)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare peerrow jsonb; rival text; d groove_duels%rowtype; mine int; theirs int;
begin
 select to_jsonb(m) into peerrow from groove_meet(token,player,zone,px,pz,angle) m;
 select sid into rival from groove_sessions where left(sid,16)=target and actor<>player and area=zone and zone<>'leave' and seen>now()-interval '6 seconds';
 if cmd in ('wave','invite') then
 if rival is null or left(rival,16) is distinct from target then raise exception 'unavailable'; end if;
 if cmd='wave' then
 update groove_sessions set waved=now(),wave_to=rival where sid=token and (waved is null or waved<now()-interval '2 seconds');
 else
 perform pg_advisory_xact_lock(781958);
 delete from groove_duels where expires<now();
 if not exists(select 1 from groove_duels where phase in ('invite','play') and (token in (a,b) or rival in (a,b) or player in(actor_a,actor_b) or (select actor from groove_sessions where sid=rival) in(actor_a,actor_b))) then
 insert into groove_duels(a,b,format_size,round_bars) values(token,rival,series,bars);
 elsif not exists(select 1 from groove_duels where a=token and b=rival and phase='invite') then raise exception 'unavailable';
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
 'duel',case when d.id is not null then jsonb_build_object('id',d.id,'phase',d.phase,'sender',token=d.a,'seed',d.seed,'mine',mine,'bars',d.round_bars,'format',d.format_size,'attempt',d.turn_no,
 'wins',case when token=d.a then d.wins_a else d.wins_b end,
 'losses',case when token=d.a then d.wins_b else d.wins_a end,
 'last',case when token=d.a then d.previous_a else d.previous_b end,
 'otherLast',case when token=d.a then d.previous_b else d.previous_a end) end);
end $$;
revoke all on function public.groove_series(text,text,text,real,real,real,text,text,uuid,int,int,int,int) from public,anon,authenticated;
grant execute on function public.groove_series(text,text,text,real,real,real,text,text,uuid,int,int,int,int) to service_role;

create index if not exists groove_zone_seen on groove_sessions(area,seen);
create function groove_district(token text,player text,zone text,px real,pz real,angle real,cmd text,target text,match_id uuid,pts int,series int,attempt int,bars int)
returns jsonb language plpgsql set search_path=public as $$
declare payload jsonb; peers jsonb; greeting jsonb; opponent text;
begin
 payload=groove_named(token,player,zone,px,pz,angle,cmd,target,match_id,pts,series,attempt,bars);
 select jsonb_agg(jsonb_build_object('peer',left(g.sid,16),'nickname',coalesce(n.nickname,'Dancer'),'xpos',g.x,'zpos',g.z,'facing',g.heading,'outfit',v.state->'style','medals',v.state->'stars','busy',exists(select 1 from groove_duels d where g.actor in(d.actor_a,d.actor_b) and phase in ('invite','play') and expires>now())) order by g.actor) into peers
 from (select distinct on (actor) * from groove_sessions where area=zone and zone<>'leave' and actor<>player and seen>now()-interval '6 seconds' order by actor,seen desc,sid) g
 left join groove_names n using(actor) left join groove_preview_saves v on v.player_id=g.actor;
 if coalesce(payload->>'wave',payload->>'waveBack') is not null then
 select jsonb_build_object('name',coalesce(n.nickname,'Dancer'),'peer',left(g.sid,16)) into greeting from groove_waves w left join groove_names n on n.actor=w.sender left join groove_sessions g on g.actor=w.sender and g.area=zone where w.recipient=player and w.notice=coalesce(payload->>'wave',payload->>'waveBack')::uuid order by g.seen desc limit 1;
 end if;
 if payload#>>'{duel,id}' is not null then
 select case when a=token then actor_b else actor_a end into opponent from groove_duels where id=(payload#>>'{duel,id}')::uuid and token in(a,b);
 payload=jsonb_set(payload,'{duel}',(payload->'duel')||jsonb_build_object('outfit',(select state->'style' from groove_preview_saves where player_id=opponent),'medals',(select state->'stars' from groove_preview_saves where player_id=opponent)));
 end if;
 return (payload-'peer')||jsonb_build_object('peers',coalesce(peers,'[]'::jsonb),'greeting',greeting);
end $$;
revoke all on function groove_district(text,text,text,real,real,real,text,text,uuid,int,int,int,int) from public,anon,authenticated;
grant execute on function groove_district(text,text,text,real,real,real,text,text,uuid,int,int,int,int) to service_role;
