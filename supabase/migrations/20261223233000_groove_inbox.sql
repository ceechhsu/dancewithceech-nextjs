create table public.groove_waves(recipient text, sender text, notice uuid not null default gen_random_uuid(), sent_at timestamptz not null default now(), primary key(recipient,sender));
alter table public.groove_waves enable row level security;
revoke all on public.groove_waves from public,anon,authenticated;
grant select,insert,update,delete on public.groove_waves to service_role;
create function public.groove_inbox(token text,player text,zone text,px real,pz real,angle real,cmd text,target text,match_id uuid,pts int,series int,attempt int)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare payload jsonb; dest text; pending uuid;
begin
 payload=groove_series(token,player,zone,px,pz,angle,case when cmd in ('dismiss','reply') then 'poll' else cmd end,target,match_id,pts,series,attempt);
 if cmd='wave' then
 select actor into strict dest from groove_sessions where left(sid,16)=target and actor<>player;
 elsif cmd in ('dismiss','reply') then
 delete from groove_waves where recipient=player and notice=match_id returning sender into dest;
 end if;
 if dest is not null and cmd in ('wave','reply') then
 insert into groove_waves(recipient,sender) values(dest,player)
 on conflict(recipient,sender) do update set notice=excluded.notice,sent_at=now() where groove_waves.sent_at<now()-interval '2 seconds';
 end if;
 select notice into pending from groove_waves where recipient=player order by sent_at limit 1;
 return payload||jsonb_build_object('wave',pending);
end $$;
revoke all on function public.groove_inbox(text,text,text,real,real,real,text,text,uuid,int,int,int) from public,anon,authenticated;
grant execute on function public.groove_inbox(text,text,text,real,real,real,text,text,uuid,int,int,int) to service_role;
