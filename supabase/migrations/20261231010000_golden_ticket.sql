-- Verification requests also hold the revocable browser
-- session after a successful code exchange. No raw codes or cookies are stored.
create table public.golden_ticket_requests (
  id uuid primary key default gen_random_uuid(),
  campaign text not null,
  email text not null check (email = lower(btrim(email))),
  mailbox text not null,
  network_hash text not null,
  token_hash text unique,
  code_hash text,
  attempts integer not null default 0 check (attempts between 0 and 5),
  accepted_at timestamptz not null default now(),
  verified_at timestamptz
);
create index golden_ticket_mailbox on public.golden_ticket_requests (mailbox, accepted_at);
create index golden_ticket_network on public.golden_ticket_requests (network_hash, accepted_at);

create table public.golden_tickets (
  id uuid primary key default gen_random_uuid(),
  campaign text not null,
  mailbox text not null,
  ticket_day date not null,
  request_id uuid not null references public.golden_ticket_requests(id),
  claimed_at timestamptz not null default now(),
  unique (campaign, mailbox, ticket_day)
);

alter table public.golden_ticket_requests enable row level security;
alter table public.golden_tickets enable row level security;
revoke all on public.golden_ticket_requests, public.golden_tickets from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.golden_ticket_requests to service_role;
grant select, insert on public.golden_tickets to service_role;

create function public.golden_ticket(
  p_action text, p_campaign text, p_today date, p_token_hash text,
  p_email text default null, p_code_hash text default null,
  p_network_hash text default null, p_session_hash text default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  r public.golden_ticket_requests%rowtype;
  v_day date := (now() at time zone 'America/Los_Angeles')::date;
  v_mailbox text;
  v_days jsonb;
begin
  -- A request crossing midnight must retry against the next day's entry window.
  if p_action in ('send','verify','claim') and p_today is distinct from v_day then
    return '{"retry":true}';
  end if;

  if p_action in ('send','verify','claim') and
     (p_campaign is null or p_campaign not in ('new-year-2027','new-year-2027-preview')
      or v_day not between date '2026-12-30' and date '2027-01-05') then
    return '{"retry":true}';
  end if;

  if p_action = 'send' then
    -- Gmail aliases share a daily entry. Retain the exact delivery address.
    v_mailbox := case when split_part(p_email,'@',2) in ('gmail.com','googlemail.com')
      then replace(split_part(split_part(p_email,'@',1),'+',1),'.','') || '@gmail.com'
      else p_email end;
    perform pg_advisory_xact_lock(291201, hashtext(v_mailbox));
    perform pg_advisory_xact_lock(291202, hashtext(p_network_hash));
    if exists (select from public.golden_ticket_requests where mailbox = v_mailbox
        and accepted_at > now() - interval '1 minute')
      or (select count(*) from public.golden_ticket_requests where mailbox = v_mailbox
        and accepted_at > now() - interval '1 hour') >= 5
      or (select count(*) from public.golden_ticket_requests where network_hash = p_network_hash
        and accepted_at > now() - interval '1 hour') >= 20 then
      return '{"limited":true}';
    end if;
    delete from public.golden_ticket_requests where verified_at is null
      and accepted_at <= now() - interval '1 hour';
    insert into public.golden_ticket_requests (campaign, email, mailbox, network_hash, token_hash, code_hash)
      values (p_campaign, p_email, v_mailbox, p_network_hash, p_token_hash, p_code_hash);
    return '{"reserved":true}';
  end if;

  select * into r from public.golden_ticket_requests
    where campaign = p_campaign and token_hash = p_token_hash for update;
  if not found then return '{"verified":false}'; end if;
  if p_action = 'forget' then
    update public.golden_ticket_requests set token_hash = null, code_hash = null where id = r.id;
    return '{"verified":false}';
  end if;

  -- A phone may reload the page while the visitor checks their inbox.
  if p_action = 'status' and r.verified_at is null and r.code_hash is not null
     and r.attempts < 5 and r.accepted_at > now() - interval '10 minutes' then
    return '{"verified":false,"pending":true}';
  end if;

  if p_action = 'verify' then
    if r.verified_at is not null or r.code_hash is null or r.attempts >= 5
      or r.accepted_at <= now() - interval '10 minutes' or p_session_hash is null then
      return '{"verified":false}';
    end if;
    if p_code_hash is distinct from r.code_hash or (p_email is not null and r.email <> p_email) then
      update public.golden_ticket_requests set attempts = attempts + 1 where id = r.id;
      return '{"verified":false}';
    end if;
    update public.golden_ticket_requests
      set verified_at = now(), code_hash = null, token_hash = p_session_hash where id = r.id;
  elsif p_action not in ('claim','status') or r.verified_at is null
      or r.verified_at <= now() - interval '168 hours' then
    return '{"verified":false}';
  end if;

  if p_action in ('verify','claim') then
    insert into public.golden_tickets (campaign, mailbox, ticket_day, request_id)
      values (p_campaign, r.mailbox, v_day, r.id)
      on conflict (campaign, mailbox, ticket_day) do nothing;
  end if;
  select jsonb_agg(ticket_day order by ticket_day) into v_days from public.golden_tickets
    where campaign = p_campaign and mailbox = r.mailbox;
  return jsonb_build_object('verified',true,'days',coalesce(v_days,'[]'::jsonb));
end
$$;

revoke all on function public.golden_ticket(text,text,date,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.golden_ticket(text,text,date,text,text,text,text,text) to service_role;
