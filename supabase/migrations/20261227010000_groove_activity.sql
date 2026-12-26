-- Cumulative snapshots. A retry or a late heartbeat cannot add time twice.
create table public.groove_activity (
 segment uuid primary key,
 person text not null,
 visit uuid not null,
 guest boolean not null,
 label text,
 started timestamptz not null default now(),
 updated timestamptz not null default now(),
 seq int not null,
 active_ms int not null check (active_ms between 0 and 3600000),
 counters jsonb not null,
 converted boolean not null default false
);
create index groove_activity_started on public.groove_activity(started);
create index groove_activity_visit on public.groove_activity(visit) where guest;
alter table public.groove_activity enable row level security;
revoke all on public.groove_activity from public,anon,authenticated;
grant select,insert,update,delete on public.groove_activity to service_role;

create function public.groove_track(
 who text, device text, visitor text, session_key uuid, bucket uuid,
 sequence_no int, elapsed int, stats jsonb, previous_guest uuid
) returns void language plpgsql security invoker set search_path=public as $$
declare
 is_guest boolean:=who like 'guest:%';
 display_name text;
begin
 if is_guest then
  if visitor is null then return; end if;
  select nickname into display_name from groove_guests where actor=who;
 else
  if not exists(select from groove_active where actor=who and sid=device) then return; end if;
  select nickname into display_name from groove_names where actor=who;
  if previous_guest is not null then
   update groove_activity set converted=true where guest and visit=previous_guest
    and updated>=now()-interval '30 minutes' and not converted;
  end if;
 end if;
 insert into groove_activity as a(segment,person,visit,guest,label,seq,active_ms,counters)
 values(bucket,case when is_guest then visitor else who end,session_key,is_guest,display_name,sequence_no,elapsed,stats)
 on conflict(segment) do update set
  updated=now(),seq=excluded.seq,active_ms=greatest(a.active_ms,excluded.active_ms),
  counters=excluded.counters,label=coalesce(excluded.label,a.label)
 where a.person=excluded.person and a.visit=excluded.visit and a.seq<excluded.seq and a.guest=excluded.guest;
 -- Keep retention independent from any player's saves or records.
 if sequence_no=1 then delete from groove_activity where started<now()-interval '61 days'; end if;
end $$;
revoke all on function public.groove_track(text,text,text,uuid,uuid,int,int,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.groove_track(text,text,text,uuid,uuid,int,int,jsonb,uuid) to service_role;
