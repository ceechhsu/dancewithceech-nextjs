-- Challenge rounds are private. They never write attempts or award normal progress.
create table public.beatfirst_duels (
  id uuid primary key,
  sender text not null,
  invitee text not null,
  opponent text check (opponent<>sender),
  state jsonb not null,
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.beatfirst_duels enable row level security;
revoke all on public.beatfirst_duels from public,anon,authenticated,service_role;
grant select,insert,update on public.beatfirst_duels to service_role;
create index beatfirst_duels_sender on public.beatfirst_duels(sender,created_at desc);
create index beatfirst_duels_invitee on public.beatfirst_duels(invitee,created_at desc);
create index beatfirst_duels_opponent on public.beatfirst_duels(opponent,updated_at desc);

-- Reserve once before delivery. Concurrent requests share the same rate limits.
create function public.beatfirst_reserve_duel(
  p_id uuid, p_sender text, p_invitee text, p_state jsonb
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(281074,hashtext(p_sender));
  perform pg_advisory_xact_lock(281075,hashtext(p_invitee));
  if exists(select from public.beatfirst_duels where id=p_id)
    or (select count(*) from public.beatfirst_duels where sender=p_sender
      and created_at>now()-interval '24 hours')>=10
    or (select count(*) from public.beatfirst_duels where invitee=p_invitee
      and created_at>now()-interval '24 hours')>=5
    or exists(select from public.beatfirst_duels where sender=p_sender and invitee=p_invitee
      and created_at>now()-interval '10 minutes')
  then return false; end if;
  insert into public.beatfirst_duels(id,sender,invitee,state) values(p_id,p_sender,p_invitee,p_state);
  return true;
end
$$;
revoke all on function public.beatfirst_reserve_duel(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.beatfirst_reserve_duel(uuid,text,text,jsonb) to service_role;
