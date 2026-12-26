-- Historical daily totals only. No user identifiers or Google credentials.
create table public.owner_website_profile_clicks (
  day date primary key,
  clicks integer not null check (clicks >= 0)
);
alter table public.owner_website_profile_clicks enable row level security;
revoke all on public.owner_website_profile_clicks from public, anon, authenticated;
grant select on public.owner_website_profile_clicks to service_role;
