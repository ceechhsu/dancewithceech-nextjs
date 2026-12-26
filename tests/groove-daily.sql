begin;
set local role service_role;
do $$
declare
 p text:=repeat('d',64); a jsonb; b jsonb; n integer; buckets int[]; today text;
begin
 insert into groove_active values(p,p,now());
 a:=groove_daily(p,p,null,null,0);
 today:=a->>'day';
 if jsonb_array_length(a->'boxes')<>3 or not (groove_daily(p,'other',0,today,0)?'paused') then raise exception 'access';end if;
 for i in 0..2 loop
  a:=groove_daily(p,p,i,today,0);
  if a#>>'{reward,item}' is null then raise exception 'no reward';end if;
  b:=groove_daily(p,p,i,today,0);
  if b->>'reward' is not null or jsonb_array_length(b->'history')<>i+1 or b->'coins'<>a->'coins' then raise exception 'duplicate';end if;
 end loop;
 if not (groove_daily(p,p,3,today,0)?'stale') then raise exception 'fourth';end if;
 if not (groove_daily(p,p,1,'1900-01-01',0)?'stale') then raise exception 'stale';end if;
 a:=groove_daily('guest:'||p,p,0,today,100);
 if a#>>'{reward,item}' is distinct from 'coins' then raise exception 'guest fallback';end if;
 select count(*) into n from groove_preview_saves where player_id='guest:'||p;
 if n<>0 then raise exception 'guest account';end if;
 execute 'select array_agg(c order by c) from (select count(*)::int c from generate_series(0,999) roll group by '||
 (select substring(prosrc from 'tier:=(case [^;]+);') from pg_proc where proname='groove_daily')||') odds' into buckets;
 if buckets is distinct from array[1,19,80,300,600] then raise exception 'rates';end if;
end $$;
rollback;
