-- Owner-initiated Google connections. Payload is encrypted by the server.
create table public.owner_website_grants (
  provider text primary key check (provider in ('reports','business')),
  payload text not null,
  connected_at timestamptz not null default now()
);
alter table public.owner_website_grants enable row level security;
revoke all on public.owner_website_grants from public, anon, authenticated;
grant select,insert,update,delete on public.owner_website_grants to service_role;
