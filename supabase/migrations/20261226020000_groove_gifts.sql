create table public.groove_gifts(
 player text not null, day date not null, slot int not null check(slot between 0 and 2),
 place int not null check(place between 0 and 9 and (slot<2 or place<3)),
 opened timestamptz, rarity text, prize text, amount int,
 primary key(player,day,slot)
);
alter table public.groove_gifts enable row level security;
revoke all on public.groove_gifts from public,anon,authenticated;
grant select,insert,update on public.groove_gifts to service_role;

create function public.groove_daily(who text,device text,box_no int,expected text,rev int)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare
 today date := (now() at time zone 'UTC')::date;
 visitor boolean := who like 'guest:%';
 first_spot int; second_spot int; roll int; tier text; item text; qty int;
 saved jsonb; result jsonb; current_rev int; power int; stamp bigint:=floor(extract(epoch from now())*1000);
begin
 perform pg_advisory_xact_lock(hashtextextended(who,123));
 if not visitor and not exists(select from groove_active where actor=who and sid=device) then return '{"paused":true}'; end if;
 if not exists(select from groove_gifts where player=who and day=today) then
  first_spot:=floor(random()*5);
  second_spot:=5+floor(random()*5);
  insert into groove_gifts(player,day,slot,place) values
   (who,today,0,first_spot),(who,today,1,second_spot),(who,today,2,floor(random()*3));
 end if;
 if box_no is not null then
  if expected is distinct from today::text or box_no not between 0 and 2 then return '{"stale":true}';end if;
  if not visitor then
   select revision,state into current_rev,saved from groove_preview_saves where player_id=who;
   if coalesce(current_rev,0) is distinct from rev then return '{"stale":true}';end if;
  end if;
  if exists(select from groove_gifts where player=who and day=today and slot=box_no and opened is null) then
   roll:=floor(random()*100);
   tier:=case when roll<50 then 'Common' when roll<75 then 'Uncommon' when roll<90 then 'Rare' when roll<98 then 'Epic' else 'Legendary' end;
   item:=case when roll<75 then case when random()<0.50 then 'snack' else 'coins' end
     when visitor then 'coins' when roll<90 then 'cap' when roll<98 then 'jacket' else 'suit' end;
   if item='snack' and not visitor then
    power:=least(100,coalesce((saved#>>'{energy,value}')::int,100)+greatest(0,stamp-coalesce((saved#>>'{energy,at}')::bigint,stamp))/6000);
    if power>=100 then item:='coins';
    else
     qty:=least(100-power,case when roll<50 then 15 else 40 end);
     saved:=jsonb_set(saved,'{energy}',jsonb_build_object('value',power+qty,'at',stamp,'meal',coalesce((saved#>>'{energy,meal}')::bigint,0)));
     update groove_preview_saves set state=saved,revision=rev+1,updated_at=now() where player_id=who;
     current_rev:=rev+1;
    end if;
   end if;
   if item in ('cap','jacket','suit') and exists(select from groove_gifts where player=who and prize=item) then item:='coins';end if;
   qty:=case when item='coins' then case when roll<50 then 5+5*floor(random()*2) when roll<75 then 20 when roll<90 then 50 when roll<98 then 100 else 200 end
    when item='snack' then coalesce(qty,case when roll<50 then 15 else 40 end) else 1 end;
   update groove_gifts set opened=now(),rarity=tier,prize=item,amount=qty where player=who and day=today and slot=box_no;
   result:=jsonb_build_object('item',item,'qty',qty,'tier',tier,'energy',saved->'energy','revision',coalesce(current_rev,0));
  end if;
 end if;
 return jsonb_build_object('day',today,'reward',result,
  'boxes',(select jsonb_agg(jsonb_build_object('place',place,'done',opened is not null) order by slot) from groove_gifts where player=who and day=today),
  'history',(select coalesce(jsonb_agg(h order by h.opened desc),'[]') from (select opened,rarity,prize,amount from groove_gifts where player=who and opened is not null order by opened desc limit 30) h),
  'coins',(select coalesce(sum(amount),0) from groove_gifts where player=who and prize='coins'),
  'wear',(select coalesce(jsonb_agg(prize),'[]') from groove_gifts where player=who and prize in ('cap','jacket','suit')));
end $$;
revoke all on function public.groove_daily(text,text,int,text,int) from public,anon,authenticated;
grant execute on function public.groove_daily(text,text,int,text,int) to service_role;
