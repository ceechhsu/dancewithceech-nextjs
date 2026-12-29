# Golden Ticket drawing · January 6, 2027

At **noon Pacific on Wednesday, January 6**, open the **production** Dance With Ceech Supabase SQL Editor as the database owner. Run the drawing below, then look up the three winners and email each one privately. The site collects entries. The drawing and winner emails are manual.

## Draw once

Run the **whole block** together. The database clock prevents an early draw. The transaction locks this drawing, shuffles every eligible ticket once and keeps the first appearance of each mailbox. Someone with seven tickets gets seven chances. They can win only one prize. The saved order includes alternates. Running the block again preserves that order, even for an empty drawing.

```sql
begin;
set local search_path = pg_catalog;
select pg_advisory_xact_lock(291203, 20270106);
do $draw$
begin
  if now() < timestamptz '2027-01-06 12:00:00 America/Los_Angeles' then
    raise exception 'Wait until January 6, 2027 at noon Pacific.';
  end if;

  create schema if not exists golden_ticket_owner;
  revoke all on schema golden_ticket_owner from public, anon, authenticated, service_role;
  if to_regclass('golden_ticket_owner.draw_2027') is null then
    create table golden_ticket_owner.draw_2027 (
      place bigint primary key,
      ticket_id uuid unique not null references public.golden_tickets(id),
      request_id uuid not null references public.golden_ticket_requests(id),
      drawn_at timestamptz not null default now()
    );
    revoke all on golden_ticket_owner.draw_2027 from public, anon, authenticated, service_role;
    alter table golden_ticket_owner.draw_2027 enable row level security;

    insert into golden_ticket_owner.draw_2027 (place, ticket_id, request_id)
    with shuffled as materialized (
      select t.id, t.request_id, t.mailbox, gen_random_uuid() as draw_key
      from public.golden_tickets t
      join public.golden_ticket_requests r
        on r.id = t.request_id and r.mailbox = t.mailbox and r.campaign = t.campaign
      where t.campaign = 'new-year-2027'
        and t.ticket_day between date '2026-12-30' and date '2027-01-05'
        and (t.claimed_at at time zone 'America/Los_Angeles')::date = t.ticket_day
        and r.verified_at is not null and r.verified_at <= t.claimed_at
    ), first_per_mailbox as (
      select distinct on (mailbox) id, request_id, draw_key
      from shuffled
      order by mailbox, draw_key, id
    )
    select row_number() over (order by draw_key, id), id, request_id
    from first_per_mailbox;
  end if;
end
$draw$;
commit;
```

## Look up the winners

Run this read-only query after the transaction commits. It returns the verified delivery address associated with each selected ticket. Keep results private. If there are fewer than three eligible people, contact only those available and record the shortfall. Leave the saved order intact.

```sql
select d.place, d.ticket_id, r.email,
       d.drawn_at at time zone 'America/Los_Angeles' as drawn_pacific
from golden_ticket_owner.draw_2027 d
join public.golden_ticket_requests r on r.id = d.request_id
where d.place between 1 and 3
order by d.place;
```

## Notify and track replies

1. Award **60 minutes** of online coaching and a practice plan to first place, **30 minutes** of focused coaching to second, and a **10-minute** tune-up to third. Check eligibility and one prize per person. If the same person appears under different emails, keep their highest place and move down the saved order.
2. Email each winner separately from an inbox you monitor. Include their prize, the exact response deadline with time zone, and instructions to reply with a dance video of themselves or a private link you can open. Give them **72 hours from the time you send their notification**. A notice sent January 6 at 12:15 p.m. Pacific has a January 9 deadline at 12:15 p.m. Pacific.
3. Keep a private log of place, prize, time sent, deadline and response. Check link access promptly. Review each video privately before coaching. Keep contact details, videos and links out of the repository.
4. If someone declines or misses the deadline, fill that prize from the next unused place. For the first alternate, replace `where d.place between 1 and 3` in the lookup with `where d.place = 4`. Continue in order, skipping anyone already selected. Give each alternate their own 72 hours. If the lookup returns no more rows, record the unfilled prize.
