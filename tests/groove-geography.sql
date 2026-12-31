begin;
set local role service_role;
do $$
declare
 p text:=repeat('a',64); d text:=repeat('b',64); v text:=repeat('c',64);
 g uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); k uuid:=gen_random_uuid();
 guest_actor text:='guest:'||p;
 rpc text:='groove_track_geo(text,text,text,uuid,uuid,int,int,jsonb,uuid,text,text,text)';
 client text;
begin
 foreach client in array array['anon','authenticated'] loop
  if has_function_privilege(client,rpc,'execute')
    or has_any_column_privilege(client,'groove_activity','select,insert,update') then
   raise exception 'client access to player locations';
  end if;
 end loop;
 if not exists(select from pg_class where oid='groove_activity'::regclass and relrowsecurity)
    or not has_function_privilege('service_role',rpc,'execute') then raise exception 'RLS or service access'; end if;

 perform groove_track_geo(guest_actor,d,null,g,b,1,0,'{}',null,'US','CA','Oakland');
 perform groove_track_geo(p,d,null,s,k,1,0,'{}',g,'US','CA','Oakland');
 if exists(select from groove_activity) then raise exception 'missing visitor or inactive account accepted'; end if;

 -- A legacy write can gain location only from a fresh heartbeat for that same visit and person.
 perform groove_track(guest_actor,d,v,g,b,2,1200,'{}',null);
 perform groove_track_geo(guest_actor,d,v,g,b,1,1300,'{}',null,'US','CA','Oakland');
 perform groove_track_geo(guest_actor,d,v,g,b,2,1400,'{}',null,'US','CA','Oakland');
 perform groove_track_geo(guest_actor,d,v,s,b,3,1500,'{}',null,'US','CA','Oakland');
 perform groove_track_geo(guest_actor,d,p,g,b,3,1600,'{}',null,'US','CA','Oakland');
 if not exists(select from groove_activity where segment=b and seq=2 and active_ms=1200
   and country_code is null and city is null and region is null) then raise exception 'retry or foreign write'; end if;

 perform groove_track_geo(guest_actor,d,v,g,b,3,1800,'{"start0":1}',null,' ca ',' QC ',' Montréal ');
 perform groove_track_geo(guest_actor,d,v,g,b,4,1700,'{"start0":1}',null,'US','CA','Oakland');
 perform groove_track(guest_actor,d,v,g,b,5,1600,'{"start0":1}',null);
 perform groove_device(p,d,'open','{}');
 perform groove_track_geo(p,v,null,s,k,1,0,'{}',g,'US','CA','Oakland');
 if exists(select from groove_activity where converted or not guest) then raise exception 'wrong device'; end if;
 perform groove_track_geo(p,d,null,s,k,1,800,'{}',g,'JP','13','東京');
 perform groove_track_geo(guest_actor,d,p,s,k,2,1200,'{}',null,'US','CA','Oakland');
 if (select count(*) from groove_activity)<>2 or
    not exists(select from groove_activity where segment=b and guest and person=v and converted and seq=5
       and active_ms=1800 and counters->>'start0'='1' and country_code='CA' and region='QC' and city='Montréal') or
    not exists(select from groove_activity where segment=k and not guest and person=p and seq=1
       and active_ms=800 and country_code='JP' and region='13' and city='東京') then
  raise exception 'location, counters, session or conversion changed';
 end if;

 -- Invalid fields must not break tracking or attach a different country's city.
 b:=gen_random_uuid();
 perform groove_track_geo(p,d,null,s,b,1,100,'{}',null,'ZZ','CA','Oakland');
 perform groove_track_geo(p,d,null,s,b,2,200,'{}',null,null,'CA','Oakland');
 if not exists(select from groove_activity where segment=b and seq=2 and country_code is null
    and region is null and city is null) then raise exception 'invalid or missing country'; end if;
 perform groove_track_geo(p,d,null,s,b,3,300,'{}',null,'US','2001:db8::1','192.0.2.1');
 perform groove_track_geo(p,d,null,s,b,4,400,'{}',null,'GB','ENG','London');
 if not exists(select from groove_activity where segment=b and country_code='US' and region is null
    and city is null and seq=4) then raise exception 'mixed or unsafe location'; end if;

 update groove_activity set started=now()-interval '62 days' where segment=b;
 update groove_activity set started=now()-interval '60 days' where segment=k;
 b:=gen_random_uuid();
 perform groove_track_geo(p,d,null,s,b,1,100,'{}',null,'DE',repeat('a',81),E'Berlin\n');
 if (select count(*) from groove_activity)<>3 or
   not exists(select from groove_activity where segment=k and city='東京') or
   not exists(select from groove_activity where segment=b and country_code='DE' and region is null and city is null)
   then raise exception 'retention or invalid label'; end if;
 perform groove_device(p,d,'release','{}');
 perform groove_track_geo(p,d,null,s,k,2,600,'{}',null,'US','CA','Oakland');
 if exists(select from groove_activity where segment=k and seq<>1) then raise exception 'released account'; end if;
end $$;
rollback;
