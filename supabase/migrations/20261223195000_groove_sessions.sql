create table public.groove_sessions (
 sid text primary key, actor text not null, area text not null,
 x real not null, z real not null, heading real not null, seen timestamptz not null
);
alter table public.groove_sessions enable row level security;
revoke all on public.groove_sessions from public,anon,authenticated;
grant select,insert,update,delete on public.groove_sessions to service_role;
create function public.groove_meet(token text, player text, zone text, px real, pz real, angle real)
returns table(peer text, same_account boolean, xpos real, zpos real, facing real, outfit jsonb, medals jsonb)
language plpgsql security invoker set search_path=public as $$
begin
 delete from groove_sessions where seen<now()-interval '12 seconds';
 if zone='leave' then delete from groove_sessions where sid=token and actor=player; return; end if;
 insert into groove_sessions values(token,player,zone,px,pz,angle,now())
 on conflict(sid) do update set area=zone,x=px,z=pz,heading=angle,seen=now();
 return query select left(g.sid,16),g.actor=player,g.x,g.z,g.heading,v.state->'style',v.state->'stars'
 from groove_sessions g left join groove_preview_saves v on v.player_id=g.actor
 where g.sid<>token and g.area=zone and g.seen>now()-interval '6 seconds' order by g.seen desc limit 1;
end $$;
revoke all on function public.groove_meet(text,text,text,real,real,real) from public,anon,authenticated;
grant execute on function public.groove_meet(text,text,text,real,real,real) to service_role;
