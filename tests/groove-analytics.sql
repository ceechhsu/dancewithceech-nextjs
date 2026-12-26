begin;
set local role service_role;
do $$
declare
 p text:=repeat('a',64);d text:=repeat('b',64);v text:=repeat('c',64);
 g uuid:=gen_random_uuid();b uuid:=gen_random_uuid();s uuid:=gen_random_uuid();k uuid:=gen_random_uuid();
begin
 if has_table_privilege('anon','groove_activity','select') or has_table_privilege('authenticated','groove_activity','insert') or
 has_function_privilege('anon','groove_track(text,text,text,uuid,uuid,int,int,jsonb,uuid)','execute') then raise exception 'permissions';end if;
 perform groove_track('guest:'||p,d,v,g,b,1,0,'{}',null);
 perform groove_track('guest:'||p,d,v,g,b,3,60000,'{"start0":1,"pass0":1}',null);
 perform groove_track('guest:'||p,d,v,g,b,2,30000,'{}',null);
 perform groove_track('guest:'||p,d,v,g,b,3,60000,'{}',null);
 perform groove_track(p,d,null,s,k,1,0,'{}',g);
 if (select count(*) from groove_activity)<>1 or (select converted from groove_activity) then raise exception 'inactive session';end if;
 perform groove_device(p,d,'open','{}');
 perform groove_track(p,d,null,s,k,1,0,'{}',g);
 perform groove_track(p,d,null,s,k,2,12000,'{"buy0":1}',null);
 if (select sum(active_ms) from groove_activity)<>72000 or
 not exists(select from groove_activity where guest and converted and counters->>'pass0'='1' and person=v)
 then raise exception 'deduplication, session or attribution';end if;
end $$;
rollback;
