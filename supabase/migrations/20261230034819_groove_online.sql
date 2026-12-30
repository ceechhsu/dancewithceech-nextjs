create or replace function public.groove_district(token text,player text,zone text,px real,pz real,angle real,cmd text,target text,match_id uuid,pts int,series int,attempt int,bars int)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare payload jsonb; peers jsonb; greeting jsonb; opponent text;
begin
 -- In private rooms keep the normal heartbeat, but skip the entire social pipeline.
 if zone='private' then
  if cmd is distinct from 'poll' then raise exception 'unavailable'; end if;
  perform groove_meet(token,player,zone,0,0,0);
  payload='{}'::jsonb;
 else
  payload=groove_named(token,player,zone,px,pz,angle,cmd,target,match_id,pts,series,attempt,bars);
  select jsonb_agg(jsonb_build_object('peer',left(g.sid,16),'nickname',coalesce(n.nickname,t.nickname,'Dancer'),'xpos',g.x,'zpos',g.z,'facing',g.heading,'outfit',coalesce(t.outfit,v.state->'style'),'medals',coalesce(t.medals,v.state->'stars'),'busy',exists(select 1 from groove_duels d where g.actor in(d.actor_a,d.actor_b) and phase in ('invite','play') and expires>now())) order by g.actor) into peers
  from (select distinct on (actor) * from groove_sessions where area=zone and zone<>'leave' and actor<>player and seen>now()-interval '6 seconds' order by actor,seen desc,sid) g
  left join groove_guests t using(actor) left join groove_names n using(actor) left join groove_preview_saves v on v.player_id=g.actor;
  if coalesce(payload->>'wave',payload->>'waveBack') is not null then
  select jsonb_build_object('name',coalesce(n.nickname,t.nickname,'Dancer'),'peer',left(g.sid,16)) into greeting from groove_waves w left join groove_guests t on t.actor=w.sender left join groove_names n on n.actor=w.sender left join groove_sessions g on g.actor=w.sender and g.area=zone where w.recipient=player and w.notice=coalesce(payload->>'wave',payload->>'waveBack')::uuid order by g.seen desc limit 1;
  end if;
  if payload#>>'{duel,id}' is not null then
  select case when a=token then actor_b else actor_a end into opponent from groove_duels where id=(payload#>>'{duel,id}')::uuid and token in(a,b);
  payload=jsonb_set(payload,'{duel}',(payload->'duel')||jsonb_build_object('outfit',(select state->'style' from groove_preview_saves where player_id=opponent),'medals',(select state->'stars' from groove_preview_saves where player_id=opponent)));
  if player like 'guest:%' or opponent like 'guest:%' then
   payload=jsonb_set(payload,'{duel}',((payload->'duel')-'lifetimeWins'-'lifetimeLosses')||jsonb_build_object('casual',true));
  end if;
  if opponent like 'guest:%' then
   payload=jsonb_set(payload,'{duel}',(payload->'duel')||coalesce((select jsonb_build_object('nickname',nickname,'outfit',outfit,'medals',medals) from groove_guests where actor=opponent),'{}'::jsonb));
  end if;
  end if;
 end if;
 -- Use the same freshness window as the room roster. Count each actor once,
 -- even when they switch devices. Other rooms contribute only to this total.
 return (payload-'peer')||jsonb_build_object(
  'peers',coalesce(peers,'[]'::jsonb),'greeting',greeting,
  'onlineCount',(select count(distinct actor) from groove_sessions where seen>now()-interval '6 seconds')
 );
end $$;
revoke all on function groove_district(text,text,text,real,real,real,text,text,uuid,int,int,int,int) from public,anon,authenticated;
grant execute on function groove_district(text,text,text,real,real,real,text,text,uuid,int,int,int,int) to service_role;
