begin;
set local role service_role;
do $$
declare r jsonb; a int; b int; today text;
begin
 perform groove_device('crew-test','phone','open','{}');
 insert into groove_preview_saves(player_id,revision,state) values('crew-test',1,'{"energy":{"value":60},"points":123}');
 r:=groove_legends('crew-test','phone',null,null,1);
 a:=r#>>'{active,0}';b:=r#>>'{active,1}';today:=r->>'day';
 assert a<>b and (r->>'seconds')::int between 1 and 1800;
 assert groove_legends('crew-test','old',a,today,1)?'paused';
 assert groove_legends('crew-test','phone',a,'yesterday',1)->>'reason'='left';
 assert groove_legends('crew-test','phone',a,today,0)->>'reason'='reload';
 r:=groove_legends('crew-test','phone',a,today,1);
 assert (r->>'score')::int in (99,100) and r#>>'{energy,value}'='30';
 assert groove_legends('crew-test','phone',a,today,2)->>'reason'='used';
 assert groove_legends('crew-test','phone',b,today,2)#>>'{energy,value}'='0';
 assert (select revision=3 and state->>'points'='123' from groove_preview_saves where player_id='crew-test');
 assert groove_legends('guest:crew','tab',a,today,29)->>'reason'='rest';
 assert groove_legends('guest:crew','tab',a,today,30)?'score';
 assert groove_legends('guest:crew','new',a,today,100)->>'reason'='used';
end $$;
rollback;
