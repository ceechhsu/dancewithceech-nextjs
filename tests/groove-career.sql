begin;
set local role service_role;
do $$
declare
 a text:=repeat('a',64); b text:=repeat('b',64); c text:=repeat('c',64); g text:='guest:'||repeat('0',64);
 sid text:=repeat('d',64); peer text:=repeat('e',64); other text:=repeat('f',64);
 body jsonb; result jsonb; ticket_id uuid; player text; response jsonb; ghost jsonb; old_ghost jsonb;
 today date:=(clock_timestamp() at time zone 'America/Los_Angeles')::date;
 r jsonb; i int; j int; total int:=0; mission_sets int;
begin
 if has_function_privilege('anon','public.groove_career(text,text,text,jsonb)','execute')
 or has_table_privilege('authenticated','public.groove_ghosts','select') then raise exception 'access'; end if;
 perform groove_device(a,sid,'open','{}');
 perform groove_device(b,peer,'open','{}');
 perform groove_device(c,other,'open','{}');
 insert into groove_names(actor,nickname) values(a,'Funky One'),(b,'Funky Two');
 insert into groove_preview_saves(player_id,revision,state) values(a,1,'{"stars":[0,1],"style":{"hat":3,"dance":2},"points":500}');
 if groove_career(a,peer,'read','{}') is not null then raise exception 'wrong device'; end if;
 select count(distinct groove_mission_set(today+i1)) into mission_sets from generate_series(0,120) as f(i1);
 if mission_sets<10 then raise exception 'daily rotation'; end if;
 r:=groove_career(g,sid,'read','{}');
 if r->>'day' is distinct from today::text or (r->>'resetAt')::timestamptz is distinct from ((today+1)::timestamp at time zone 'America/Los_Angeles')
   or r->>'coins'<>'0' or r->>'xp'<>'0' or jsonb_array_length(r->'missions')<>3 or r->'completed'<>'[]'
   or r->'missions'<>groove_career(a,sid,'read','{}')->'missions' then raise exception 'fresh %',r; end if;
 ticket_id:=gen_random_uuid();
 body:=jsonb_build_object('kind','lesson','mask','10101010','bpm',99.3,'slug','instrumental-native-02','bars',4,
   'level',1,'opponent',0,'durationMs',9000,'ticket',ticket_id);
 if groove_career(a,sid,'begin',body||'{"mask":"bad"}') is not null then raise exception 'malformed mask'; end if;
 if groove_career(a,sid,'begin',body||'{"durationMs":0}') is not null then raise exception 'duration'; end if;
 if groove_career(a,sid,'begin',body)->>'ticket' is distinct from ticket_id::text
  or groove_career(a,sid,'get',body) is distinct from body
  or groove_career(b,peer,'get',body) is not null then raise exception 'bound'; end if;
 result:=jsonb_build_object('score',100,'taps','[0,1,2]'::jsonb,'ticket',ticket_id,'share',true,'nickname','Imposter','outfit','{"hat":7}'::jsonb);
 if groove_career(a,sid,'finish',result) is not null then raise exception 'early'; end if;
 update groove_career_runs set started=now()-interval '6 minutes' where actor=a;
 if groove_career(a,sid,'finish',result) is not null or groove_career(a,sid,'get',body) is not null then raise exception 'expired'; end if;
 perform groove_career(a,sid,'begin',body);
 update groove_career_runs set started=now()-interval '10 seconds' where actor=a;
 if groove_career(a,sid,'finish',result||'{"taps":[],"score":0}')->>'xp' is distinct from '0'
  or groove_career(a,sid,'finish',result) is not null then raise exception 'zero taps or replay'; end if;
 -- Complete the lesson and each possible battle goal for guest and owner.
 foreach player in array array[g,a] loop
  for i in 0..3 loop
   ticket_id:=gen_random_uuid();
   body:=body||jsonb_build_object('ticket',ticket_id,'opponent',i,'target',85,'seed',0,
      'kind',case when i=0 then 'lesson' when i=3 then 'ghost' else 'battle' end);
   result:=result||jsonb_build_object('ticket',ticket_id,'share',i<>1);
   if groove_career(player,sid,'begin',body) is null then raise exception 'begin'; end if;
   update groove_career_runs set started=clock_timestamp()-interval '20 seconds' where actor=player;
   if groove_career(player,peer,'finish',result) is not null then raise exception 'wrong device finish'; end if;
   response:=groove_career(player,sid,'finish',result);
   if response->>'xp' is distinct from ((i+1)*20)::text or groove_career(player,sid,'finish',result) is not null then raise exception 'finish %',response; end if;
   if i=0 and response->>'coins'<>'25' then raise exception 'lesson'; end if;
   if (player=g or i<2) and response->'ghosts'<>'[]' then raise exception 'published without opt-in'; end if;
   if player=a and i=2 then old_ghost:=response->'ghosts'->0; end if;
  end loop;
  if response->>'coins'<>'250' or response->>'bonusEarned'<>'true' or jsonb_array_length(response->'completed')<>3 then raise exception 'awards %',response; end if;
 end loop;
 if jsonb_array_length(response->'ghosts')<>1 or old_ghost->>'id'=response#>>'{ghosts,0,id}'
  or response#>>'{ghosts,0,own}'<>'true' then raise exception 'replacement'; end if;
 ghost:=groove_career(b,peer,'read','{}')#>'{ghosts,0}';
 if ghost->>'nickname' is distinct from 'Funky One' or ghost->>'own'<>'false' or ghost->'medals'<>'[0,1]'
  or ghost#>>'{outfit,hat}'<>'3' or ghost->'taps'<>result->'taps' or ghost->>'score'<>'100'
  or ghost->>'mask'<>'10101010' or ghost ?| array['sid','actor','ticket','target','email'] then raise exception 'public ghost %',ghost; end if;
 -- A sub-90 score adds 10 XP only, and never duplicates a bonus.
 ticket_id:=gen_random_uuid();
 perform groove_career(a,sid,'begin',body||jsonb_build_object('ticket',ticket_id));
 update groove_career_runs set started=clock_timestamp()-interval '20 seconds' where actor=a;
 response:=groove_career(a,sid,'finish',result||jsonb_build_object('ticket',ticket_id,'score',80,'share',false));
 if response->>'xp'<>'90' or response->>'coins'<>'250' or response#>>'{ghosts,0,id}'<>ghost->>'id' then raise exception 'repeat'; end if;
 insert into groove_career_days(actor,played,xp,completed) values(g,today-1,10,3),(a,today-1,10,4);
 for j in 1..2 loop
  response:=groove_career(a,sid,'import',jsonb_build_object('guestKey',g));
  if response->>'xp' is distinct from '190' or response->>'coins'<>'500' then raise exception 'merge %',response; end if;
 end loop;
 if groove_career(a,'','balance','{}') is distinct from '{"coins":500}'::jsonb then raise exception 'wallet'; end if;
 if groove_career(b,peer,'import',jsonb_build_object('guestKey',g)) is not null
  or groove_career(g,sid,'read','{}') is not null or exists(select from groove_career_days where actor=g) then raise exception 'second import'; end if;
 insert into groove_sessions(sid,actor,area,x,z,heading,seen)
  values(sid,a,'club',0,0,0,now()),(peer,b,'club',0,0,0,now()),(other,c,'city',0,0,0,now());
 response:=groove_career(b,peer,'peers',jsonb_build_object('peers',jsonb_build_array(left(sid,16),left(other,16))));
 if response is distinct from jsonb_build_object(left(sid,16),190) then raise exception 'peer XP %',response; end if;
 if groove_career(b,peer,'remove','{}')->'ghosts'='[]' or groove_career(a,sid,'remove','{}')->'ghosts'<>'[]' then raise exception 'removal'; end if;
end $$;
rollback;
