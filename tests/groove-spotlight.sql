begin;
set local role service_role;
do $$
declare
 a text:=repeat('1',64); b text:=repeat('2',64); g text:='guest:'||repeat('3',64);
 d text:=repeat('4',64); dev text:=repeat('5',64);
 h bigint:=floor(extract(epoch from clock_timestamp())/3600)::bigint;
 lvl integer:=groove_stage_level(h); upcoming integer:=groove_stage_level(h+1);
 snap jsonb; again jsonb; ticket uuid; r jsonb;
begin
 if has_function_privilege('anon','public.groove_spotlight(text)','execute')
  or has_function_privilege('authenticated','public.groove_stage_roll()','execute')
  or has_function_privilege('anon','public.groove_studio_board(text,text,text,int,uuid,int,int,real[])','execute')
  or has_table_privilege('authenticated','public.groove_stage_board','select')
  or has_table_privilege('anon','public.groove_stage_clock','select')
  or has_table_privilege('authenticated','public.groove_stage_credits','update')
  or groove_spotlight('not-an-account') is not null
 then raise exception 'access restriction failed'; end if;
 if (select count(distinct groove_stage_level(t)) from generate_series(h,h+35) t)<>36
  or (select count(distinct groove_stage_level(t)/4) from generate_series(h,h+8) t)<>9
  or groove_stage_level(h+36)<>lvl then raise exception 'incomplete rotation'; end if;

 snap:=groove_spotlight(a);
 if snap#>'{current,roster}'<>'[]'::jsonb or snap#>>'{mine,nextHour}' is not null
 or snap#>>'{next,cutoff}' is not null or snap#>>'{mine,shows}'<>'0' then raise exception 'empty stage %',snap; end if;

 perform groove_device(a,dev,'open','{}');
 insert into groove_names(actor,nickname) values(a,'Alpha'),(b,'Bravo'),(d,'Delta');
 insert into groove_preview_saves(player_id,revision,state) values(a,1,'{"style":{"hat":3}}');
 insert into groove_guests(actor,nickname,outfit,medals) values(g,'Guest0001','{"hat":5}','[]');
 insert into groove_studio_top(studio,lesson,score,nickname,outfit,actor,finished) values
  (lvl/4,lvl,87,'Bravo','{}',b,now()-interval '2 hours'),
  (lvl/4,lvl,87,'Guest0001','{}',g,now()-interval '2 hours'),
  (lvl/4,lvl,66,'Delta','{}',d,now()-interval '2 hours'),
  (lvl/4,lvl,51,'B R A V O','{}',null,now()),
  (upcoming/4,upcoming,60,'Alpha','{}',a,now());

 ticket:=gen_random_uuid();
 perform groove_studio_board(a,dev,'start',lvl,ticket,null,0);
 update groove_studio_runs set started=now()-interval '20 seconds' where actor=a;
 if groove_studio_board(a,dev,'finish',lvl,ticket,97,15000,array[0,50]::real[]) is not null
 or groove_studio_board(a,dev,'finish',lvl,ticket,97,15000,array[0,null]::real[]) is not null then
  raise exception 'unsafe replay data';
 end if;
 r:=groove_studio_board(a,dev,'finish',lvl,ticket,97,15000,array[0.01,1.4,2]::real[]);
 if r is null or r->0->>'score'<>'97' or r->0?'taps' or r->0?'actor' then raise exception 'leaderboard shape %',r; end if;
 if groove_studio_board(a,dev,'finish',lvl,ticket,100,15000,array[0]::real[]) is not null then raise exception 'replayed ticket'; end if;

 -- Advance the synthetic clock only, simulating an hour while no one was there.
 update groove_stage_clock set slot=h-1;
 snap:=groove_spotlight(a);
 if (snap#>>'{current,hour}')::bigint<>h*3600000 or (snap#>>'{next,hour}')::bigint<>(h+1)*3600000
  or (snap#>>'{current,level}')::integer<>lvl or (snap#>>'{next,level}')::integer<>upcoming
  or snap#>>'{current,best}'<>'97' or snap#>>'{current,cutoff}'<>'87' or snap#>>'{next,cutoff}' is not null
  or jsonb_array_length(snap#>'{current,roster}')<>3 or jsonb_array_length(snap#>'{next,roster}')<>1
  or snap#>>'{current,roster,0,name}'<>'Alpha' or snap#>>'{current,roster,0,me}'<>'true'
  or snap#>>'{current,roster,0,style,hat}'<>'3' or snap#>>'{current,roster,0,shows}'<>'1'
  or snap#>'{current,roster,0,taps}' is distinct from '[0.01,1.4,2]'::jsonb
  or snap#>>'{current,roster,1,name}'<>'Guest0001' or snap#>>'{current,roster,2,name}'<>'Bravo'
  or snap#>>'{current,roster,1,taps}' is not null or snap#>>'{mine,shows}'<>'1'
  or (snap#>>'{mine,nextHour}')::bigint<>(h+1)*3600000 or (snap#>>'{mine,nextLevel}')::int<>upcoming
  or snap::text like '%'||a||'%' or snap::text like '%'||g||'%' or snap::text like '%"actor"%'
 then raise exception 'incorrect cast %',snap; end if;

 if groove_spotlight(g)#>>'{current,roster,1,me}'<>'true'
  or groove_spotlight(g)#>>'{current,roster,0,me}'<>'false'
  or groove_spotlight(d)#>>'{mine,shows}'<>'0' then raise exception 'personal placement'; end if;
 update groove_names set nickname='Another' where actor=a;
 update groove_studio_top set score=100 where actor=d;
 again:=groove_spotlight(a);
 if snap#>'{current,roster}' is distinct from again#>'{current,roster}'
  or again#>>'{next,roster,0,name}'<>'Another'
  or again#>>'{mine,shows}'<>'1' or again#>>'{leaders,0,name}'<>'Another'
 then raise exception 'encore reranked or double counted %',again; end if;

 -- A lower result cannot update the best's playback. A tied replay can.
 ticket:=gen_random_uuid();
 perform groove_studio_board(a,dev,'start',lvl,ticket,null,0);
 update groove_studio_runs set started=now()-interval '20 seconds' where actor=a;
 perform groove_studio_board(a,dev,'finish',lvl,ticket,80,15000,array[1]::real[]);
 if (select taps from groove_stage_board where lesson=lvl and actor=a) is distinct from array[0.01,1.4,2]::real[] then
  raise exception 'lower score replaced playback';
 end if;
 ticket:=gen_random_uuid();
 perform groove_studio_board(a,dev,'start',lvl,ticket,null,0);
 update groove_studio_runs set started=now()-interval '20 seconds' where actor=a;
 perform groove_studio_board(a,dev,'finish',lvl,ticket,97,15000,array[2]::real[]);
 if (select taps from groove_stage_board where lesson=lvl and actor=a) is distinct from array[2]::real[] then raise exception 'new tie stale playback'; end if;
 ticket:=gen_random_uuid();
 perform groove_studio_board(a,dev,'start',lvl,ticket,null,0);
 update groove_studio_runs set started=now()-interval '20 seconds' where actor=a;
 perform groove_studio_board(a,dev,'finish',lvl,ticket,97,15000);
 if (select taps from groove_stage_board where lesson=lvl and actor=a) is not null then raise exception 'legacy client played mismatched taps'; end if;

 -- Before the first post-boundary score, capture the old podium and award the
 -- two elapsed rotations exactly once, even without any stage listeners.
 update groove_stage_clock set slot=h-72;
 update groove_studio_top set score=10 where actor=d;
 again:=groove_spotlight(a);
 if again#>>'{current,roster,0,name}'<>'Delta' or again#>>'{mine,shows}'<>'5'
  or groove_spotlight(d)#>>'{mine,shows}'<>'2' or groove_spotlight(a)#>>'{mine,shows}'<>'5'
 then raise exception 'missed unattended shows %',again; end if;
end $$;
rollback;
