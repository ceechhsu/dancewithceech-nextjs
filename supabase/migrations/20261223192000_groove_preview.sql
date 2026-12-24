create table public.groove_preview_saves (
 player_id text primary key,
 revision integer not null check (revision>0),
 state jsonb not null check (jsonb_typeof(state)='object' and octet_length(state::text)<4096),
 updated_at timestamptz not null default now()
);
alter table public.groove_preview_saves enable row level security;
revoke all on public.groove_preview_saves from public,anon,authenticated;
grant select,insert,update on public.groove_preview_saves to service_role;