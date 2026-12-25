-- Temporary presence only. Never insert guest progress in account saves.
create unlogged table public.groove_guests(
 actor text primary key check(actor like 'guest:%'),
 nickname text not null unique check(nickname ~ '^Guest[0-9]{4}$'),
 outfit jsonb not null, medals jsonb not null, touched timestamptz not null default now()
);
alter table public.groove_guests enable row level security;
revoke all on public.groove_guests from public,anon,authenticated;
grant select,insert,update,delete on public.groove_guests to service_role;
create index groove_guest_expiry on public.groove_guests(touched);

create or replace function groove_record() returns trigger language plpgsql set search_path=public as $$
begin
if tg_op='INSERT' then
 new.actor_a=(select actor from groove_sessions where sid=new.a);
 new.actor_b=(select actor from groove_sessions where sid=new.b);
elsif new.phase='done' and old.phase='play' and new.actor_a<>new.actor_b
 and new.actor_a not like 'guest:%' and new.actor_b not like 'guest:%' then
 insert into groove_results(battle,winner,loser,format_size,bars,won,lost) values(new.id,
 case when new.wins_a>new.wins_b then new.actor_a else new.actor_b end,
 case when new.wins_a>new.wins_b then new.actor_b else new.actor_a end,new.format_size,new.round_bars,greatest(new.wins_a,new.wins_b),least(new.wins_a,new.wins_b)) on conflict do nothing;
end if;
return new;
end $$;
create or replace function groove_district(token text,player text,zone text,px real,pz real,angle real,cmd text,target text,match_id uuid,pts int,series int,attempt int,bars int)
returns jsonb language plpgsql set search_path=public as $$
declare payload jsonb; peers jsonb; greeting jsonb; opponent text;
begin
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
 return (payload-'peer')||jsonb_build_object('peers',coalesce(peers,'[]'::jsonb),'greeting',greeting);
end $$;
revoke all on function groove_district(text,text,text,real,real,real,text,text,uuid,int,int,int,int) from public,anon,authenticated;
grant execute on function groove_district(text,text,text,real,real,real,text,text,uuid,int,int,int,int) to service_role;

create function public.groove_guest(who text,device text,op text,args jsonb)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare nm text; candidate text; payload jsonb;
begin
 if op is distinct from 'meet' or who !~ '^guest:[a-f0-9]{64}$' or device !~ '^[a-f0-9]{64}$' then raise exception 'unavailable'; end if;
 select nickname into nm from groove_guests where actor=who;
 if nm is null then
  perform pg_advisory_xact_lock(781961);
  delete from groove_waves where (sender like 'guest:%' or recipient like 'guest:%') and sent_at<now()-interval '30 minutes';
  delete from groove_duels where (actor_a like 'guest:%' or actor_b like 'guest:%') and expires<now();
  delete from groove_guests where touched<now()-interval '30 minutes';
  select nickname into nm from groove_guests where actor=who;
  if nm is null then
   for i in 1..32 loop
    candidate='Guest'||lpad(floor(random()*10000)::int::text,4,'0');
    if exists(select 1 from groove_names where canonical=lower(candidate)) then continue; end if;
    insert into groove_guests(actor,nickname,outfit,medals) values(who,candidate,args->'outfit',args->'medals')
    on conflict do nothing returning nickname into nm;
    exit when nm is not null;
   end loop;
   if nm is null then raise exception 'unavailable'; end if;
  end if;
 end if;
 update groove_guests set touched=now(),outfit=args->'outfit',medals=args->'medals'
 where actor=who and (touched<now()-interval '1 minute' or outfit is distinct from args->'outfit' or medals is distinct from args->'medals');
 payload=groove_district(device,who,args->>'zone',(args->>'px')::real,(args->>'pz')::real,(args->>'angle')::real,args->>'cmd',args->>'target',(args->>'match_id')::uuid,(args->>'pts')::int,(args->>'series')::int,(args->>'attempt')::int,(args->>'bars')::int);
 return payload||jsonb_build_object('guestName',nm);
end $$;
revoke all on function groove_guest(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function groove_guest(text,text,text,jsonb) to service_role;
