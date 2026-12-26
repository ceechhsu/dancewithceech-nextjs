-- Keep Stripe ownership separate from player-editable progress.
create table public.groove_store_orders (
 player_id text not null check (player_id ~ '^[a-f0-9]{64}$'),
 sku text not null check (sku in ('zoot','rope')),
 checkout text not null unique,
 purchased boolean not null default false,
 created_at timestamptz not null default now(),
 primary key(player_id,sku)
);
alter table public.groove_store_orders enable row level security;
revoke all on public.groove_store_orders from public,anon,authenticated;
grant select,insert,update on public.groove_store_orders to service_role;
