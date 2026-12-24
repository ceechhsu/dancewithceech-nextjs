alter table public.groove_waves add column is_reply boolean not null default false;
create or replace function public.groove_inbox(token text,player text,zone text,px real,pz real,angle real,cmd text,target text,match_id uuid,pts int,series int,attempt int)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare payload jsonb; dest text; pending uuid; returned boolean;
begin
 payload=groove_series(token,player,zone,px,pz,angle,case when cmd in ('dismiss','reply') then 'poll' else cmd end,target,match_id,pts,series,attempt);
 if cmd='wave' then
 select actor into strict dest from groove_sessions where left(sid,16)=target and actor<>player;
 elsif cmd in ('dismiss','reply') then
 delete from groove_waves where recipient=player and notice=match_id and (cmd='dismiss' or not is_reply) returning sender into dest;
 end if;
 if dest is not null and cmd in ('wave','reply') then
 insert into groove_waves(recipient,sender,is_reply) values(dest,player,cmd='reply')
 on conflict(recipient,sender) do update set notice=excluded.notice,is_reply=excluded.is_reply,sent_at=now() where groove_waves.is_reply<>excluded.is_reply or groove_waves.sent_at<now()-interval '2 seconds';
 end if;
 select notice,is_reply into pending,returned from groove_waves where recipient=player order by sent_at limit 1;
 return payload||jsonb_build_object('wave',case when not returned then pending end,'waveBack',case when returned then pending end);
end $$;
revoke all on function public.groove_inbox(text,text,text,real,real,real,text,text,uuid,int,int,int) from public,anon,authenticated;
grant execute on function public.groove_inbox(text,text,text,real,real,real,text,text,uuid,int,int,int) to service_role;
