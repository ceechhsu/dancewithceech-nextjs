-- Welcome cosmetics have no currency value and never consume a daily gift.
create table public.groove_welcome_gifts (
  receipt text primary key check (receipt ~ '^[0-9a-f]{64}$'),
  player text unique check (player ~ '^[0-9a-f]{64}$'),
  prize text not null check (prize in ('neon','cap','fire','diamond','gold')),
  equipped boolean not null default true,
  opened_at timestamptz not null default now()
);
alter table public.groove_welcome_gifts enable row level security;
revoke all on public.groove_welcome_gifts from public,anon,authenticated;
grant select,insert,update,delete on public.groove_welcome_gifts to service_role;
create index groove_welcome_expiry on public.groove_welcome_gifts(opened_at) where player is null;

-- The server passes only a hash of the browser receipt and a verified account ID.
create function public.groove_welcome(ticket text, who text, action text, device text default null)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare gift groove_welcome_gifts%rowtype; roll integer;
begin
  if ticket is null or ticket !~ '^[0-9a-f]{64}$' or action not in ('status','open','claim','wear','hide')
    or (who is not null and who !~ '^[0-9a-f]{64}$') then raise exception 'invalid request'; end if;
  if who is not null then
    perform pg_advisory_xact_lock(hashtextextended(who,123));
    if action in ('wear','hide') and not exists(select 1 from groove_active where actor=who and sid=device and sid<>'')
      then return '{"paused":true}'; end if;
    select * into gift from groove_welcome_gifts where player=who;
  end if;
  if gift.prize is null then
    perform pg_advisory_xact_lock(hashtextextended(ticket,781963));
    select * into gift from groove_welcome_gifts where receipt=ticket and player is null
      and opened_at>now()-interval '30 days';
    if action='open' and gift.prize is null then
      delete from groove_welcome_gifts where player is null and opened_at<=now()-interval '30 days';
      roll:=floor(random()*1000);
      insert into groove_welcome_gifts(receipt,player,prize)
        values(ticket,who,case when roll<600 then 'neon' when roll<900 then 'cap'
          when roll<980 then 'fire' when roll<999 then 'diamond' else 'gold' end)
        on conflict do nothing returning * into gift;
      if not found then return '{"used":true}'; end if;
    elsif who is not null and action in ('claim','open') and gift.prize is not null then
      update groove_welcome_gifts set player=who, equipped=true where receipt=ticket and player is null returning * into gift;
    end if;
  end if;
  if gift.prize is null then return '{}'::jsonb; end if;
  if action in ('wear','hide') and gift.player is not distinct from who then
    update groove_welcome_gifts set equipped=(action='wear') where receipt=gift.receipt returning * into gift;
  end if;
  return jsonb_build_object('item',gift.prize,'wearing',gift.equipped,'saved',gift.player is not null);
end $$;

-- Guest progress and the receipt transfer commit together. A stale save never spends the gift.
create function public.groove_welcome_import(who text, device text, args jsonb, ticket text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare gift jsonb; result jsonb;
begin
  result:=groove_device(who,device,'save',args);
  if result ? 'revision' then
    gift:=groove_welcome(ticket,who,'claim');
    if not coalesce((gift->>'saved')::boolean,false) then raise exception 'welcome gift unavailable'; end if;
    result:=result||jsonb_build_object('welcome',gift);
  end if;
  return result;
end $$;

-- Keep the view of other dancers authoritative. The game never sends a prize name.
create unlogged table public.groove_welcome_visitors (
  actor text primary key, receipt text not null references groove_welcome_gifts(receipt) on delete cascade,
  touched timestamptz not null default now()
);
alter table public.groove_welcome_visitors enable row level security;
revoke all on public.groove_welcome_visitors from public,anon,authenticated;
grant select,insert,update,delete on public.groove_welcome_visitors to service_role;
create function public.groove_welcome_meet(who text, device text, args jsonb, ticket text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare payload jsonb; roster jsonb; opponent text; reward text;
begin
  if who like 'guest:%' then
    payload:=groove_guest(who,device,'meet',args);
    if ticket is not null and exists(select 1 from groove_welcome_gifts where receipt=ticket and player is null) then
      insert into groove_welcome_visitors values(who,ticket,now()) on conflict(actor) do update
        set receipt=excluded.receipt,touched=now() where groove_welcome_visitors.receipt<>ticket or groove_welcome_visitors.touched<now()-interval '5 minutes';
    end if;
  else
    payload:=groove_device(who,device,'meet',args);
  end if;
  if jsonb_array_length(payload->'peers')>0 then
    select jsonb_agg(p||jsonb_build_object('welcome',g.prize)) into roster
      from jsonb_array_elements(payload->'peers') p
      left join groove_sessions s on left(s.sid,16)=p->>'peer'
      left join groove_welcome_visitors v on v.actor=s.actor
      left join groove_welcome_gifts g on g.equipped and (g.player=s.actor or
        (g.player is null and g.receipt=v.receipt and g.opened_at>now()-interval '30 days'));
    payload:=jsonb_set(payload,'{peers}',roster);
  end if;
  if payload#>>'{duel,id}' is not null then
    select case when a=device then actor_b else actor_a end into opponent from groove_duels
      where id=(payload#>>'{duel,id}')::uuid and device in(a,b);
    select prize into reward from groove_welcome_gifts where equipped and (player=opponent or
      (player is null and opened_at>now()-interval '30 days' and receipt=(select receipt from groove_welcome_visitors where actor=opponent)));
    if reward is not null then payload:=jsonb_set(payload,'{duel,welcome}',to_jsonb(reward)); end if;
  end if;
  return payload;
end $$;
revoke all on function public.groove_welcome(text,text,text,text),public.groove_welcome_import(text,text,jsonb,text),public.groove_welcome_meet(text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.groove_welcome(text,text,text,text),public.groove_welcome_import(text,text,jsonb,text),public.groove_welcome_meet(text,text,jsonb,text) to service_role;
