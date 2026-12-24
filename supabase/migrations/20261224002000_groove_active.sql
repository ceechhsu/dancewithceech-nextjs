create table public.groove_active(actor text primary key, sid text not null, touched timestamptz not null);
alter table public.groove_active enable row level security;
revoke all on public.groove_active from public,anon,authenticated;
grant select,insert,update on public.groove_active to service_role;

create function public.groove_device(who text, device text, op text, args jsonb)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare current_device groove_active%rowtype; rev int;
begin
 perform pg_advisory_xact_lock(hashtextextended(who,123));
 select * into current_device from groove_active where actor=who;
 if op in ('open','switch') then
  if current_device.sid is distinct from device then
   if op='open' and current_device.touched>clock_timestamp()-interval '20 seconds' then
    return '{"conflict":true}'::jsonb;
   end if;
   perform pg_advisory_xact_lock(781958);
   insert into groove_active values(who,device,clock_timestamp())
    on conflict(actor) do update set sid=excluded.sid,touched=excluded.touched;
   delete from groove_sessions where actor=who and sid<>device;
   update groove_duels set a=case when actor_a=who then device else a end,
    b=case when actor_b=who then device else b end
    where who in(actor_a,actor_b) and phase in ('invite','play') and expires>now();
  end if;
  return '{"active":true}'::jsonb;
 end if;
 if current_device.sid is distinct from device then return '{"paused":true}'::jsonb; end if;
 if op='meet' then
  if current_device.touched<clock_timestamp()-interval '3 seconds' then
   update groove_active set touched=clock_timestamp() where actor=who;
  end if;
  return groove_district(device,who,args->>'zone',(args->>'px')::real,(args->>'pz')::real,(args->>'angle')::real,args->>'cmd',args->>'target',(args->>'match_id')::uuid,(args->>'pts')::int,(args->>'series')::int,(args->>'attempt')::int,(args->>'bars')::int);
 elsif op='name' then
  return groove_name(who,args->>'action',args->>'wanted');
 elsif op='save' then
  rev=(args->>'revision')::int;
  if rev=0 then
   insert into groove_preview_saves(player_id,revision,state) values(who,1,args->'state') on conflict do nothing;
  else
   update groove_preview_saves set state=args->'state',revision=rev+1,updated_at=now() where player_id=who and revision=rev;
  end if;
  if not found then return '{"stale":true}'::jsonb; end if;
  return jsonb_build_object('revision',rev+1);
 end if;
 raise exception 'unknown operation';
end $$;
revoke all on function public.groove_device(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.groove_device(text,text,text,jsonb) to service_role;
