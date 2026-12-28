begin;
set local role service_role;

-- Exercise the actual start/finish API. Advance only the synthetic attempt.
create function pg_temp.post_score(player text, device text, lvl int, points int)
returns jsonb language plpgsql as $$
declare ticket uuid:=gen_random_uuid(); board jsonb;
begin
 if groove_studio_board(player,device,'start',lvl,ticket,null,0) is distinct from 'true'::jsonb then
  raise exception 'could not start lesson %',lvl;
 end if;
 update groove_studio_runs set started=clock_timestamp()-interval '20 seconds' where actor=player;
 board:=groove_studio_board(player,device,'finish',lvl,ticket,points,10000);
 if board is null or groove_studio_board(player,device,'finish',lvl,ticket,100,10000) is not null then
  raise exception 'missing result or duplicate finish on lesson %',lvl;
 end if;
 return board;
end $$;

do $$
declare
 a text:=repeat('a',64); sid text:=repeat('b',64);
 g text:='guest:'||repeat('c',64); peer text:=repeat('d',64);
 b jsonb; old_board jsonb; ticket uuid; i int; guest_id text;
begin
 if has_function_privilege('anon','public.groove_studio_board(text,text,text,int,uuid,int,int)','execute')
 or has_table_privilege('authenticated','public.groove_studio_top','select') then
  raise exception 'private scores exposed';
 end if;
 perform groove_device(a,sid,'open','{}');
 insert into groove_names(actor,nickname) values(a,'Blue Sky');
 insert into groove_preview_saves(player_id,revision,state) values(a,1,'{"style":{"hat":3}}');
 insert into groove_guests(actor,nickname,outfit,medals) values(g,'Guest0001','{"hat":5}','[]');

 -- Each lesson keeps a separate best, including the first and last in each studio.
 for i in 0..23 loop
  if groove_studio_board(a,sid,'read',i,null,null,0) is distinct from '[]'::jsonb then
   raise exception 'another lesson leaked into level %',i+1;
  end if;
  b:=pg_temp.post_score(a,sid,i,75+i);
  if b is distinct from jsonb_build_array(jsonb_build_object(
   'level',i+1,'score',75+i,'name','Blue Sky','style','{"hat":3}'::jsonb)) then
   raise exception 'wrong public fields or result on level %: %',i+1,b;
  end if;
 end loop;
 if groove_studio_board(a,sid,'read',24,null,null,0) is not null
 or groove_studio_board(a,sid,'read',-1,null,null,0) is not null then raise exception 'invalid lesson'; end if;

 -- A ticket for level 5 cannot post on level 6, or from a second device.
 ticket:=gen_random_uuid();
 perform groove_studio_board(a,sid,'start',4,ticket,null,0);
 update groove_studio_runs set started=clock_timestamp()-interval '20 seconds' where actor=a;
 if groove_studio_board(a,sid,'finish',5,ticket,100,10000) is not null
 or groove_studio_board(a,peer,'finish',4,ticket,100,10000) is not null
 or groove_studio_board(a,sid,'finish',4,ticket,99,10000) is null then
  raise exception 'lesson or device binding';
 end if;

 -- Renaming an account must not leave a second entry behind. Equal scores
 -- advance on a fresh performance, but a worse replay never bumps the tie.
 update groove_names set nickname='Sky Blue' where actor=a;
 b:=pg_temp.post_score(a,sid,4,100);
 if jsonb_array_length(b)<>1 or b->0->>'name'<>'Sky Blue' or b->0->>'score'<>'100' then
  raise exception 'rename or best-score replacement %',b;
 end if;
 old_board:=pg_temp.post_score(g,peer,4,100);
 if jsonb_array_length(old_board)<>2 or old_board->0->>'name'<>'Guest0001'
 or old_board->0->'style'->>'hat'<>'5' then raise exception 'guest tie %',old_board; end if;
 if pg_temp.post_score(a,sid,4,95) is distinct from old_board then raise exception 'lower score changed tie'; end if;
 b:=pg_temp.post_score(a,sid,4,100);
 if jsonb_array_length(b)<>2 or b->0->>'name'<>'Sky Blue' then raise exception 'newest tie %',b; end if;
 if pg_temp.post_score(g,peer,4,70) is distinct from b then raise exception 'guest duplicate'; end if;

 -- Real boards also contain pre-migration snapshots without an actor.
 -- Those should never occupy a second position or hide a tenth dancer.
 insert into groove_studio_top(studio,lesson,score,nickname,outfit) values
  (1,4,98,'SKYBLUE','{}'),(1,4,99,'Guest0001','{}');
 if groove_studio_board(a,sid,'read',4,null,null,0) is distinct from b then
  raise exception 'legacy name collision';
 end if;

 -- Twelve more challengers compete for the remaining eight slots in level 5.
 for i in 1..12 loop
  guest_id:='guest:'||lpad(i::text,64,'0');
  insert into groove_guests(actor,nickname,outfit,medals)
   values(guest_id,'Guest'||(1000+i)::text,'{}','[]');
  b:=pg_temp.post_score(guest_id,lpad(i::text,64,'0'),4,80+i);
 end loop;
 if jsonb_array_length(b)<>10 or b->0->>'name'<>'Sky Blue' or b->1->>'name'<>'Guest0001'
 or b->2->>'score'<>'92' or b->9->>'score'<>'85'
 or (select count(distinct e->>'name') from jsonb_array_elements(b) e)<>10
 or (select count(*) from groove_studio_top where lesson=4)<>10
 or b is distinct from groove_studio_board(g,peer,'read',4,null,null,0) then
  raise exception 'incorrect level 5 top ten %',b;
 end if;
 for i in 0..23 loop
  if i=4 then continue; end if;
  b:=groove_studio_board(g,peer,'read',i,null,null,0);
  if jsonb_array_length(b) is distinct from 1 or b->0->>'name' is distinct from 'Sky Blue' or (b->0->>'level')::int<>i+1
   or (b->0->>'score')::int<>75+i then raise exception 'level % affected by level 5: %',i+1,b; end if;
 end loop;
end $$;
rollback;
