-- Both the owner report and the draw use the same set of verified production tickets.
create view public.golden_ticket_eligible_2027 with (security_invoker = true) as
select t.id as ticket_id, t.request_id, t.mailbox, t.ticket_day, t.claimed_at, r.email
from public.golden_tickets t
join public.golden_ticket_requests r
  on r.id = t.request_id and r.mailbox = t.mailbox and r.campaign = t.campaign
where t.campaign = 'new-year-2027'
  and t.ticket_day between date '2026-12-30' and date '2027-01-05'
  and (t.claimed_at at time zone 'America/Los_Angeles')::date = t.ticket_day
  and r.verified_at is not null and r.verified_at <= t.claimed_at;

-- A singleton row also records a completed drawing with no eligible tickets.
create table public.golden_ticket_run_2027 (
  singleton boolean primary key default true check (singleton),
  drawn_at timestamptz not null default now()
);
create table public.golden_ticket_draw_2027 (
  place integer primary key check (place > 0),
  ticket_id uuid unique not null references public.golden_tickets(id),
  request_id uuid not null references public.golden_ticket_requests(id),
  provider_id text unique,
  sent_at timestamptz,
  check ((sent_at is null) = (provider_id is null)),
  check (sent_at is null or place <= 3)
);
alter table public.golden_ticket_run_2027 enable row level security;
alter table public.golden_ticket_draw_2027 enable row level security;
revoke all on public.golden_ticket_eligible_2027, public.golden_ticket_run_2027,
  public.golden_ticket_draw_2027 from public, anon, authenticated, service_role;
grant select on public.golden_ticket_eligible_2027 to service_role;
grant select, insert on public.golden_ticket_run_2027, public.golden_ticket_draw_2027 to service_role;
grant update (provider_id, sent_at) on public.golden_ticket_draw_2027 to service_role;

create function public.golden_ticket_draw() returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  pending jsonb;
begin
  if now() < timestamptz '2027-01-06 12:00:00 America/Los_Angeles' then
    return '{"status":"early","pending":[]}';
  elsif now() >= timestamptz '2027-01-07 00:00:00 America/Los_Angeles' then
    return '{"status":"expired","pending":[]}';
  end if;

  -- Concurrent calls serialize on this insert. The marker and order commit together.
  insert into public.golden_ticket_run_2027 default values on conflict do nothing;
  if found then
    insert into public.golden_ticket_draw_2027 (place, ticket_id, request_id)
    with shuffled as materialized (
      select ticket_id, request_id, mailbox, gen_random_uuid() as draw_key
      from public.golden_ticket_eligible_2027
    ), first_per_mailbox as (
      select distinct on (mailbox) ticket_id, request_id, draw_key
      from shuffled order by mailbox, draw_key, ticket_id
    )
    select row_number() over (order by draw_key, ticket_id), ticket_id, request_id
    from first_per_mailbox;
  end if;

  select jsonb_agg(jsonb_build_object('place',d.place,'ticket_id',d.ticket_id,'email',r.email) order by d.place)
    into pending
    from public.golden_ticket_draw_2027 d
    join public.golden_ticket_requests r on r.id = d.request_id
    where d.place <= 3 and d.sent_at is null;
  return jsonb_build_object('status','ready','pending',coalesce(pending,'[]'::jsonb));
end
$$;

create function public.golden_ticket_mark_sent(p_place integer, p_ticket_id uuid, p_message_id text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_message_id is null or length(btrim(p_message_id)) not between 1 and 200 then return false; end if;
  update public.golden_ticket_draw_2027 set provider_id = p_message_id, sent_at = now()
    where place = p_place and place <= 3 and ticket_id = p_ticket_id and sent_at is null;
  return found or exists (select 1 from public.golden_ticket_draw_2027
    where place = p_place and ticket_id = p_ticket_id and provider_id = p_message_id);
end
$$;

-- One private snapshot, grouped by the same mailbox used for daily entry limits.
-- An entrant using aliases is shown under their most recently verified delivery address.
create function public.golden_ticket_report() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with entrants as (
    select (array_agg(email order by ticket_day desc))[1] as email,
      jsonb_agg(ticket_day order by ticket_day) as days, max(claimed_at) as latest
    from public.golden_ticket_eligible_2027 group by mailbox
  )
  select jsonb_build_object(
    'asOf',now(),
    'drawnAt',(select drawn_at from public.golden_ticket_run_2027),
    'entrants',coalesce((select jsonb_agg(jsonb_build_object(
      'email',email,'days',days,'lastClaimAt',latest) order by latest desc, email)
      from entrants),'[]'::jsonb),
    'winners',coalesce((select jsonb_agg(jsonb_build_object(
      'place',d.place,'email',r.email,'sentAt',d.sent_at) order by d.place)
      from public.golden_ticket_draw_2027 d join public.golden_ticket_requests r on d.request_id = r.id
      where d.place <= 3),'[]'::jsonb)
  );
$$;

revoke all on function public.golden_ticket_draw(), public.golden_ticket_mark_sent(integer,uuid,text),
  public.golden_ticket_report() from public, anon, authenticated;
grant execute on function public.golden_ticket_draw(), public.golden_ticket_mark_sent(integer,uuid,text),
  public.golden_ticket_report() to service_role;
