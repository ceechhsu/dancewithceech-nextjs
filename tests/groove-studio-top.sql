begin;
do $$
declare
 g text:='guest:'||repeat('6',64); a text:=repeat('1',64);
 t uuid; b jsonb; i int;
begin
 insert into groove_guests(actor,nickname,outfit,medals) values(g,'Guest0123','{"hat":3}','[]');
 for i in 1..12 loop
  t:=gen_random_uuid();
  perform groove_studio_board(g,a,'start',i%4,t,null,0);
  if groove_studio_board(g,a,'finish',i%4,t,100,10000) is not null then raise exception 'early'; end if;
  update groove_studio_runs set started=now()-interval '30 seconds' where actor=g;
  if groove_studio_board(g,'wrong','finish',i%4,t,100,10000) is not null then raise exception 'session'; end if;
  b:=groove_studio_board(g,a,'finish',i%4,t,case when i=1 then 100 else 91 end,10000);
  if groove_studio_board(g,a,'finish',i%4,t,100,10000) is not null then raise exception 'replay'; end if;
 end loop;
 if b is null or jsonb_array_length(b)<>1 or b->0->>'score'<>'91' or b->0->>'level'<>'1'
 or b->0->>'name'<>'Guest0123' or b->0->'style'->>'hat'<>'3' then raise exception 'ranking %',b; end if;
 b:=groove_studio_board(g,a,'read',1,null,null,0);
 if jsonb_array_length(b)<>1 or b->0->>'level'<>'2' or b->0->>'score'<>'100' then raise exception 'personal best %',b; end if;
 if groove_studio_board(g,a,'read',4,null,null,0)<>'[]' then raise exception 'studio'; end if;
end $$;
rollback;
