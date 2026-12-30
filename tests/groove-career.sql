begin;
set local role service_role;
do $$
declare
 a text:=repeat('a',64); b text:=repeat('b',64); c text:=repeat('c',64); g text:='guest:'||repeat('0',64);
 sid text:=repeat('d',64); peer text:=repeat('e',64); other text:=repeat('f',64);
 body jsonb; result jsonb; ticket_id uuid; player text; response jsonb; ghost jsonb; old_ghost jsonb;
 today date:=(clock_timestamp() at time zone 'America/Los_Angeles')::date;
 r jsonb; i int; j int; daily_rival int; third_id text; rivals int[];
 lesson_goal jsonb; mission_guest text:='guest:'||repeat('1',64);
 guest_progress jsonb:='{"lessonCount":36,"progress":{"passes":[0,1,2,3],"stars":[]}}';
begin
 if has_function_privilege('anon','public.groove_career(text,text,text,jsonb)','execute')
 or has_table_privilege('authenticated','public.groove_ghosts','select') then raise exception 'access'; end if;
 perform groove_device(a,sid,'open','{}');
 perform groove_device(b,peer,'open','{}');
 perform groove_device(c,other,'open','{}');
 insert into groove_names(actor,nickname) values(a,'Funky One'),(b,'Funky Two');
 insert into groove_preview_saves(player_id,revision,state) values(a,1,'{"stars":[0,1],"style":{"hat":3,"dance":2},"points":500}');
 if groove_career(a,peer,'read','{}') is not null then raise exception 'wrong device'; end if;
 -- Every consecutive four-day window covers the whole roster exactly once.
 for i in 0..120 loop
  r:=groove_mission_set(today+i);
  if r is distinct from groove_mission_set(today+i,0)
   or jsonb_array_length(r) is distinct from 3
   or r#>>'{1,kind}' is distinct from 'battle' then raise exception 'invalid daily set %',r; end if;
  select array_agg(opponent order by opponent) into rivals from (
   select (groove_mission_set(today+i+n)#>>'{1,opponent}')::int opponent from generate_series(0,3) days(n)
  ) as window_picks;
  if rivals is distinct from array[1,2,4,5] then raise exception 'four-day rotation % at day %',rivals,i; end if;
  if (r#>>'{2,id}'='perfect' and r#>>'{2,kind}'='lesson' and r#>>'{2,min}'='100'
      or r#>>'{2,id}'='ghost' and r#>>'{2,kind}'='ghost') is not true
   or r#>>'{2,id}'=groove_mission_set(today+i+1)#>>'{2,id}' then raise exception 'third mission %',r; end if;
 end loop;
 for i in 0..35 loop
  lesson_goal:=groove_mission_set(today,i)->0;
  if lesson_goal->>'kind' is distinct from 'lesson' or lesson_goal->'level' is distinct from to_jsonb(i)
   or (lesson_goal->>'min')::int is distinct from coalesce((array[70,75,80,80,85,85,90,90])[i+1],95)
   then raise exception 'level % mission %',i,lesson_goal; end if;
 end loop;
 r:=groove_career(g,sid,'read','{}');
 if r->>'day' is distinct from today::text or (r->>'resetAt')::timestamptz is distinct from ((today+1)::timestamp at time zone 'America/Los_Angeles')
   or r->>'coins'<>'0' or r->>'xp'<>'0' or jsonb_array_length(r->'missions')<>3 or r->'completed'<>'[]'
   or r->'missions'<>groove_career(a,sid,'read','{}')->'missions' then raise exception 'fresh %',r; end if;
 daily_rival:=(r#>>'{missions,1,opponent}')::int;
 third_id:=r#>>'{missions,2,id}';
 ticket_id:=gen_random_uuid();
 body:=jsonb_build_object('kind','lesson','mask','10101010','bpm',99.3,'slug','instrumental-native-01','bars',4,
   'level',0,'opponent',0,'durationMs',9000,'ticket',ticket_id);
 if groove_career(a,sid,'begin',body||'{"mask":"bad"}') is not null then raise exception 'malformed mask'; end if;
 if groove_career(a,sid,'begin',body||'{"durationMs":0}') is not null then raise exception 'duration'; end if;
 if groove_career(a,sid,'begin',body)->>'ticket' is distinct from ticket_id::text
  or (groove_career(a,sid,'get',body) @> body) is not true
  or groove_career(b,peer,'get',body) is not null then raise exception 'bound'; end if;
 result:=jsonb_build_object('score',100,'taps','[0,1,2]'::jsonb,'ticket',ticket_id,'share',true,'nickname','Imposter','outfit','{"hat":7}'::jsonb);
 if groove_career(a,sid,'finish',result) is not null then raise exception 'early'; end if;
 update groove_career_runs set started=now()-interval '6 minutes' where actor=a;
 if groove_career(a,sid,'finish',result) is not null or groove_career(a,sid,'get',body) is not null then raise exception 'expired'; end if;
 perform groove_career(a,sid,'begin',body);
 update groove_career_runs set started=now()-interval '10 seconds' where actor=a;
 if groove_career(a,sid,'finish',result||'{"taps":[],"score":0}')->>'xp' is distinct from '0'
  or groove_career(a,sid,'finish',result) is not null then raise exception 'zero taps or replay'; end if;
 -- The same progress resolves to level 5 for a guest and an account. A signed-in
 -- client cannot point its task at an easier level by sending stale progress.
 insert into groove_preview_saves(player_id,revision,state) values(c,1,guest_progress->'progress');
 r:=groove_career(c,other,'read','{"lessonCount":36,"progress":{"passes":[],"stars":[]}}');
 if r#>>'{missions,0,level}' is distinct from '4'
  or r->'missions' is distinct from groove_career(mission_guest,other,'read',guest_progress)->'missions'
  then raise exception 'mission progress %',r; end if;
 -- A good score on the wrong lesson and an 84 on the right lesson both miss.
 -- An 85 earns credit even when the save advances before the finish RPC.
 for j in 1..3 loop
  ticket_id:=gen_random_uuid();
  r:=groove_career(c,other,'begin',body||jsonb_build_object('ticket',ticket_id,'level',case when j=1 then 0 else 4 end,'lessonCount',36));
  if r->>'ticket' is distinct from ticket_id::text then raise exception 'target begin'; end if;
  if j=3 then
   update groove_preview_saves set state='{"passes":[0,1,2,3,4],"stars":[]}',revision=2 where player_id=c;
  end if;
  update groove_career_runs set started=clock_timestamp()-interval '20 seconds' where actor=c;
  response:=groove_career(c,other,'finish',result||jsonb_build_object('ticket',ticket_id,'score',(array[99,84,85])[j]));
  if response#>>'{missions,0,done}' is distinct from (j=3)::text
   or (response->>'coins')::int is distinct from (case when j=3 then 25 else 0 end)
   then raise exception 'target finish % %',j,response; end if;
 end loop;
 r:=groove_career(c,other,'read','{"lessonCount":36}');
 if r#>>'{missions,0,done}' is distinct from 'true' or r#>>'{missions,0,level}' is distinct from '4'
  or r->>'coins' is distinct from '25' then raise exception 'completed mission shifted after saving %',r; end if;
 -- Complete the lesson, battle a different rival, defeat today's rival, then play a ghost.
 -- On perfect days the first score satisfies both lesson missions at once.
 foreach player in array array[g,a] loop
  for i in 0..3 loop
   ticket_id:=gen_random_uuid();
   body:=body||jsonb_build_object('ticket',ticket_id,
      'opponent',case when i=1 then (case when daily_rival=1 then 2 else 1 end) when i=2 then daily_rival else i end,
      'target',85,'seed',0,
      'kind',case when i=0 then 'lesson' when i=3 then 'ghost' else 'battle' end);
   result:=result||jsonb_build_object('ticket',ticket_id,'share',i<>1);
   if groove_career(player,sid,'begin',body) is null then raise exception 'begin'; end if;
   update groove_career_runs set started=clock_timestamp()-interval '20 seconds' where actor=player;
   if groove_career(player,peer,'finish',result) is not null then raise exception 'wrong device finish'; end if;
   response:=groove_career(player,sid,'finish',result);
   if response->>'xp' is distinct from ((i+1)*20)::text or groove_career(player,sid,'finish',result) is not null then raise exception 'finish %',response; end if;
   if i<2 and (response->>'coins')::int is distinct from (case when third_id='perfect' then 100 else 25 end)
    then raise exception 'unexpected lesson or wrong rival award %',response; end if;
   if response#>>'{missions,1,done}' is distinct from (i>=2)::text then raise exception 'rival award %',response; end if;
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
-- Legacy awards must not be relabeled as today's new objectives.
do $$
declare
 legacy text:='guest:'||repeat('7',64);
 today date:=(clock_timestamp() at time zone 'America/Los_Angeles')::date;
 snapshot jsonb; run_id uuid:=gen_random_uuid();
begin
 insert into groove_career_days(actor,played,xp,completed) values(legacy,today,100,7);
 snapshot:=groove_career(legacy,legacy,'read','{}');
 if snapshot->>'coins' is distinct from '250' or snapshot->>'xp' is distinct from '100'
  or snapshot->>'bonusEarned' is distinct from 'true'
  or snapshot#>'{missions,0,level}' is not null or snapshot#>'{missions,1,opponent}' is not null
  or snapshot#>>'{missions,2,id}' is distinct from 'bonus' then raise exception 'pre-upgrade awards'; end if;
 perform groove_career(legacy,legacy,'begin',jsonb_build_object('ticket',run_id,'kind','lesson','level',0,
  'durationMs',9000,'mask','10101010','bpm',100,'bars',4));
 update groove_career_runs set started=clock_timestamp()-interval '12 seconds' where actor=legacy;
 snapshot:=groove_career(legacy,legacy,'finish',jsonb_build_object('ticket',run_id,'score',90,'taps','[1]'::jsonb));
 if snapshot->>'coins' is distinct from '250' or snapshot->>'xp' is distinct from '120'
  or snapshot#>'{missions,0,level}' is not null then raise exception 'replay of legacy award'; end if;
end $$;
rollback;
