begin;
set local role service_role;
do $$
declare
 a text=repeat('a',64); b text=repeat('b',64);
 args jsonb='{"zone":"sandbox","px":0,"pz":0,"angle":0,"cmd":"poll","target":"","series":1,"bars":4,"attempt":1,"outfit":{"hair":2},"medals":[0]}';
 x jsonb; y jsonb; m uuid;
begin
 x=groove_guest('guest:'||a,a,'meet',args);
 y=groove_guest('guest:'||b,b,'meet',args);
 if x->>'guestName'=y->>'guestName' or y#>>'{peers,0,nickname}' is distinct from x->>'guestName' or y#>>'{peers,0,outfit,hair}' is distinct from '2' then raise exception 'guest identity'; end if;
 perform groove_guest('guest:'||a,a,'meet',args||jsonb_build_object('cmd','wave','target',left(b,16)));
 y=groove_guest('guest:'||b,b,'meet',args);
 if y#>>'{greeting,name}' is distinct from x->>'guestName' then raise exception 'wrong waver';end if;
 perform groove_guest('guest:'||b,b,'meet',args||jsonb_build_object('cmd','reply','match_id',y->>'wave'));
 x=groove_guest('guest:'||a,a,'meet',args);
 if x->>'waveBack' is null then raise exception 'missing reply';end if;
 x=groove_guest('guest:'||a,a,'meet',args||jsonb_build_object('cmd','invite','target',left(b,16)));
 m=(x#>>'{duel,id}')::uuid;
 y=groove_guest('guest:'||b,b,'meet',args||jsonb_build_object('cmd','accept','match_id',m));
 if y#>>'{duel,nickname}' is distinct from x->>'guestName' then raise exception 'battle name';end if;
 perform groove_guest('guest:'||a,a,'meet',args||jsonb_build_object('cmd','score','match_id',m,'pts',88));
 y=groove_guest('guest:'||b,b,'meet',args||jsonb_build_object('cmd','score','match_id',m,'pts',90));
 if y#>>'{duel,wins}' is distinct from '1' or y#>>'{duel,casual}' is distinct from 'true' or exists(select 1 from groove_results where battle=m) then raise exception 'guest record';end if;
 perform groove_name('mock','save','TestDancer');
 x=groove_district('registered','mock','sandbox',1,0,0,'invite',left(b,16),null,null,1,1,4);
 if x#>>'{duel,nickname}' is distinct from y->>'guestName' then raise exception 'mixed match';end if;
 m=(x#>>'{duel,id}')::uuid;
 perform groove_guest('guest:'||b,b,'meet',args||jsonb_build_object('cmd','accept','match_id',m));
 perform groove_guest('guest:'||b,b,'meet',args||jsonb_build_object('cmd','score','match_id',m,'pts',75));
 x=groove_district('registered','mock','sandbox',1,0,0,'score','',m,95,1,1,4);
 if x#>>'{duel,wins}' is distinct from '1' or exists(select 1 from groove_results where battle=m) then raise exception 'mixed record';end if;
end $$;
rollback;
