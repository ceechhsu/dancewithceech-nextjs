begin;
set local role service_role;
do $$
declare
 a text:=repeat('a',64); b text:=repeat('b',64); t text:=repeat('d',64); u text:=repeat('e',64);
 args jsonb:='{"zone":"gift","px":0,"pz":0,"angle":0,"cmd":"poll","target":"","series":1,"bars":4,"attempt":1,"outfit":{},"medals":[]}';
 result jsonb; gift jsonb; prize text;
begin
 if has_table_privilege('anon','groove_welcome_gifts','select') or has_function_privilege('authenticated','groove_welcome(text,text,text,text)','execute') then raise exception 'exposed';end if;
 gift:=groove_welcome(t,null,'open');prize:=gift->>'item';
 if prize is null or gift<>groove_welcome(t,null,'open') or gift<>groove_welcome(t,null,'status') then raise exception 'guest reroll';end if;
 perform groove_welcome_meet('guest:'||a,a,args,t);
 result:=groove_welcome_meet('guest:'||b,b,args,null);
 if result#>>'{peers,0,welcome}' is distinct from prize then raise exception 'missing peer cosmetic';end if;
 perform groove_welcome(t,null,'hide');
 if groove_welcome_meet('guest:'||b,b,args,null)#>>'{peers,0,welcome}' is not null then raise exception 'hide'; end if;
 perform groove_device(a,a,'open','{}');
 result:=groove_welcome_import(a,b,'{"revision":0,"state":{}}',t);
 if not (result?'paused') then raise exception 'inactive session';end if;
 result:=groove_welcome_import(a,a,'{"revision":5,"state":{}}',t);
 if not (result?'stale') or not (groove_welcome(t,null,'status')?'item') then raise exception 'stale claim';end if;
 result:=groove_welcome_import(a,a,'{"revision":0,"state":{"passes":[0],"stars":[],"points":5,"style":{}}}',t);
 if result#>>'{welcome,item}' is distinct from prize or result#>>'{welcome,saved}' is distinct from 'true' then raise exception 'transfer'; end if;
 if groove_welcome(t,b,'claim')?'item' or groove_welcome(t,null,'open')?'item' then raise exception 'replay';end if;
 if groove_welcome(u,a,'open')->>'item' is distinct from prize or (select count(*) from groove_welcome_gifts)<>1 then raise exception 'second device';end if;
 if not (groove_welcome(u,a,'hide',b)?'paused') or groove_welcome(u,a,'hide',a)->>'wearing'<>'false' then raise exception 'account toggle'; end if;
 -- Expiring the guest should only remove its temporary multiplayer link.
 update groove_guests set touched=now()-interval '31 minutes' where actor='guest:'||a;
 perform groove_welcome_meet('guest:'||repeat('c',64),repeat('c',64),args,null);
 if exists(select from groove_welcome_visitors where actor='guest:'||a)
   or groove_welcome(u,a,'status')->>'item' is distinct from prize then raise exception 'guest expiry';end if;
 if exists(select from groove_gifts) then raise exception 'daily consumed'; end if;
end $$;
rollback;
