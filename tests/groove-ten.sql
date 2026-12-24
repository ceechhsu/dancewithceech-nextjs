begin;
set local role service_role;
do $$
declare i int; j int; k int; r jsonb; ids uuid[]; f int; b int; w uuid[];
begin
for i in 1..10 loop
 perform groove_name('tenmock'||i,'save','TenDancer '||i);
 perform groove_district('ten'||i,'tenmock'||i,'tenOnly',0,0,0,'poll','',null,null,1,1,4);
end loop;
for j in 1..10 loop
 for i in 1..10 loop
  r=groove_district('ten'||i,'tenmock'||i,'tenOnly',i,j,0,'poll','',null,null,1,1,4);
  if jsonb_array_length(r->'peers') is distinct from 9 then raise exception 'roster %',i;end if;
  for k in 1..10 loop
   if k<>i and not exists(select from jsonb_array_elements(r->'peers') p where p->>'nickname'='TenDancer '||k and p->>'peer'='ten'||k and (p->>'zpos')::int=case when k<i then j else j-1 end) then raise exception 'movement % % %',i,j,k;end if;
  end loop;
 end loop;
end loop;
for i in 1..10 loop
 perform groove_district('ten'||i,'tenmock'||i,'tenOnly',i,0,0,'wave','ten'||(i%10+1),null,null,1,1,4);
end loop;
for i in 1..10 loop
 r=groove_district('ten'||i,'tenmock'||i,'tenOnly',i,0,0,'poll','',null,null,1,1,4);
 if r#>>'{greeting,name}' is distinct from 'TenDancer '||((i+8)%10+1) then raise exception 'wave %',i;end if;
 w[i]=(r->>'wave')::uuid;
end loop;
for i in 1..10 loop
 perform groove_district('ten'||i,'tenmock'||i,'tenOnly',i,0,0,'reply','',w[i],null,1,1,4);
end loop;
for i in 1..10 loop
 r=groove_district('ten'||i,'tenmock'||i,'tenOnly',i,0,0,'poll','',null,null,1,1,4);
 if r->>'waveBack' is null or r#>>'{greeting,name}' is distinct from 'TenDancer '||(i%10+1) then raise exception 'reply %',i;end if;
end loop;
for i in 1..5 loop
 f=1+2*((i-1)%3); b=4+4*(i%2);
 r=groove_district('ten'||i,'tenmock'||i,'tenOnly',i,0,0,'invite','ten'||(i+5),null,null,f,1,b);
 ids[i]=(r#>>'{duel,id}')::uuid;
 r=groove_district('ten'||(i+5),'tenmock'||(i+5),'tenOnly',i+5,0,0,'accept','',ids[i],null,1,1,4);
 if r#>>'{duel,nickname}' is distinct from 'TenDancer '||i or r#>>'{duel,bars}' is distinct from b::text or r#>>'{duel,format}' is distinct from f::text then raise exception 'match %',i;end if;
end loop;
for j in 1..6 loop
 for i in 1..5 loop
  f=1+2*((i-1)%3);
  if j>f+1 then continue; end if;
  perform groove_district('ten'||i,'tenmock'||i,'tenOnly',i,0,0,'score','',ids[i],80+i,f,j,4);
  r=groove_district('ten'||(i+5),'tenmock'||(i+5),'tenOnly',i+5,0,0,'poll','',ids[i],null,f,j,4);
  if r#>>'{duel,theirs}' is not null or r#>>'{duel,id}' is distinct from ids[i]::text then raise exception 'leak %',i;end if;
 end loop;
 for i in reverse 5..1 loop
  f=1+2*((i-1)%3);
  if j>f+1 then continue; end if;
  k=case when j=1 then 80+i when j%2=0 then 60+i else 90+i end;
  r=groove_district('ten'||(i+5),'tenmock'||(i+5),'tenOnly',i+5,0,0,'score','',ids[i],k,f,j,4);
  if r#>>'{duel,otherLast}' is distinct from (80+i)::text or r#>>'{duel,losses}' is distinct from (j/2)::text then raise exception 'score % %',i,j;end if;
  r=groove_district('ten'||i,'tenmock'||i,'tenOnly',i,0,0,'poll','',ids[i],null,f,j,4);
  if r#>>'{duel,otherLast}' is distinct from k::text or r#>>'{duel,wins}' is distinct from (j/2)::text or r#>>'{duel,lifetimeWins}' is distinct from (case when j=f+1 then '1' else '0' end) then raise exception 'record % %',i,j;end if;
 end loop;
end loop;
perform groove_district('ten10','tenmock10','elsewhere',0,0,0,'poll','',null,null,1,1,4);
perform groove_district('ten9','tenmock9','leave',0,0,0,'poll','',null,null,1,1,4);
r=groove_district('ten1','tenmock1','tenOnly',0,0,0,'poll','',null,null,1,1,4);
if jsonb_array_length(r->'peers') is distinct from 7 then raise exception 'exit';end if;
end $$;
select 'ten passed' as result;
rollback;
