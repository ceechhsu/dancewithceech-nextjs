begin;
set local role service_role;
do $$
declare
 a text=repeat('a',64); b text=repeat('b',64); c text=repeat('c',64);
 ga text='guest:'||b; gc text='guest:'||c;
 city jsonb='{"zone":"city","px":1,"pz":2,"angle":0,"cmd":"poll","target":"","series":1,"bars":4,"attempt":1,"outfit":{"hair":2},"medals":[]}';
 lesson jsonb=city||'{"zone":"private"}'; club jsonb=city||'{"zone":"club"}';
 x jsonb; y jsonb; m uuid;
begin
 if has_function_privilege('anon','groove_district(text,text,text,real,real,real,text,text,uuid,int,int,int,int)','execute')
 or has_function_privilege('authenticated','groove_district(text,text,text,real,real,real,text,text,uuid,int,int,int,int)','execute') then
  raise exception 'Direct public access to presence';
 end if;
 perform groove_device('student',a,'open','{}');
 perform groove_welcome_meet('student',a,city,null);
 x=groove_welcome_meet(ga,b,city,null);
 if x->>'onlineCount' is distinct from '2' or jsonb_array_length(x->'peers')<>1 then raise exception 'Initial city'; end if;
 -- Lesson/tour rooms maintain a heartbeat but should not expose one another.
 x=groove_welcome_meet('student',a,lesson,null);
 if x is distinct from '{"onlineCount":2,"peers":[],"greeting":null}'::jsonb then raise exception 'Student privacy %',x; end if;
 y=groove_welcome_meet(ga,b,city,null);
 if y->>'onlineCount' is distinct from '2' or y->'peers'<>'[]'::jsonb then raise exception 'City should include learner'; end if;
 begin
  perform groove_welcome_meet(ga,b,city||jsonb_build_object('cmd','invite','target',left(a,16)),null);
  raise exception 'Studio challenge succeeded';
 exception when raise_exception then if sqlerrm<>'unavailable' then raise; end if;
 end;
 x=groove_guest(gc,c,'meet',lesson);
 if x->>'onlineCount' is distinct from '3' or x->'peers'<>'[]'::jsonb then raise exception 'Private room leaked peers'; end if;
 begin
  perform groove_guest(gc,c,'meet',lesson||jsonb_build_object('cmd','wave','target',left(a,16)));
  raise exception 'Private wave succeeded';
 exception when raise_exception then if sqlerrm<>'unavailable' then raise; end if;
 end;
 x=groove_guest(gc,c,'meet',club);
 if x->>'onlineCount' is distinct from '3' or x->'peers'<>'[]'::jsonb then raise exception 'Empty club expected'; end if;
 -- Even if a previous session has not expired, the same dancer only counts once.
 perform groove_meet('duplicate','student','private',0,0,0);
 x=groove_device('student',a,'meet',city);
 if x->>'onlineCount' is distinct from '3' or jsonb_array_length(x->'peers')<>1 then raise exception 'Distinct actors'; end if;
 perform groove_meet('duplicate','student','leave',0,0,0);
 x=groove_device('student',a,'meet',city||jsonb_build_object('cmd','invite','target',left(b,16)));
 m=(x#>>'{duel,id}')::uuid;
 y=groove_guest(ga,b,'meet',city||jsonb_build_object('cmd','accept','match_id',m));
 if y#>>'{duel,id}' is distinct from m::text or m is null or y->>'onlineCount' is distinct from '3' then raise exception 'Dueling dancers'; end if;
 update groove_sessions set seen=now()-interval '7 seconds' where actor=gc;
 x=groove_device('student',a,'meet',city);
 if x->>'onlineCount' is distinct from '2' then raise exception 'Stale presence'; end if;
 perform groove_device('student',a,'release','{}');
 x=groove_guest(ga,b,'meet',lesson);
 if x->>'onlineCount' is distinct from '1' then raise exception 'Sign-out'; end if;
 x=groove_guest(ga,b,'meet',city||'{"zone":"leave"}');
 if x->>'onlineCount' is distinct from '0' then raise exception 'Hidden tab'; end if;
end $$;
-- The same peer IDs can be known from a previous encounter. They must stop
-- resolving when both dancers enter private rooms, even for guest viewers.
do $$
declare
 student text=repeat('1',64); member text=repeat('2',64); visitor text='guest:'||repeat('3',64);
 a text=repeat('4',64); b text=repeat('5',64); c text=repeat('6',64);
 poll jsonb='{"px":1,"pz":2,"angle":0,"cmd":"poll","target":"","series":1,"bars":4,"attempt":1,"outfit":{},"medals":[]}';
 lookup jsonb; expected jsonb; room text; roster jsonb;
begin
 perform groove_device(student,a,'open','{}');
 perform groove_device(member,b,'open','{}');
 insert into groove_career_days(actor,played,xp,completed) values(student,current_date,80,0);
 foreach room in array array['city','private','club'] loop
  poll=poll||jsonb_build_object('zone',room);
  perform groove_device(student,a,'meet',poll);
  roster=groove_device(member,b,'meet',poll);
  if room='city' then
   lookup=jsonb_build_object('peers',jsonb_build_array(roster#>>'{peers,0,peer}'));
  end if;
  perform groove_guest(visitor,c,'meet',poll);
  expected=case when room='private' then '{}'::jsonb else jsonb_build_object(left(a,16),80) end;
  if groove_career(member,b,'peers',lookup) is distinct from expected then
   raise exception 'Member peer XP visibility in %',room;
  end if;
  if groove_career(visitor,c,'peers',lookup) is distinct from expected then
   raise exception 'Guest peer XP visibility in %',room;
  end if;
 end loop;
end $$;
rollback;
