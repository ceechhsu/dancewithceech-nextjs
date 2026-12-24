begin;set local role service_role; do $$declare r jsonb; mid uuid; f int; i int; n int; a1 text;b1 text;begin
foreach f in array array[1,3,5] loop
a1='a'||f;b1='b'||f;
perform groove_series(b1,'two',a1,0,0,0,'poll','',null,null,f,1);
r=groove_series(a1,'one',a1,1,1,0,'invite',b1,null,null,f,1);
mid=(r#>>'{duel,id}')::uuid;
r=groove_series(b1,'two',a1,0,0,0,'accept','',mid,null,1,1);
if r#>>'{duel,format}' is distinct from f::text then raise exception 'format';end if;
for i in 1..f+1 loop
n=case when i=1 then 80 when i%2=0 then 95 else 60 end;
perform groove_series(b1,'two',a1,0,0,0,'score','',mid,80,f,i);
r=groove_series(a1,'one',a1,1,1,0,'poll','',mid,null,f,i);
if (r#>>'{duel,attempt}')::int is distinct from i or r#>>'{duel,theirs}' is not null then raise exception 'leak';end if;
r=groove_series(a1,'one',a1,1,1,0,'score','',mid,n,f,i);
if (r#>>'{duel,wins}')::int is distinct from i/2 or (r#>>'{duel,losses}')::int is distinct from (i-1)/2 or r#>>'{duel,phase}' is distinct from (case when i=f+1 then 'done' else 'play' end) then raise exception 'standings %',r;end if;
r=groove_series(a1,'one',a1,1,1,0,'score','',mid,100,f,i);
if r#>>'{duel,mine}' is not null then raise exception 'stale';end if;
r=groove_series(b1,'two',a1,0,0,0,'poll','',mid,null,f,i);
if (r#>>'{duel,otherLast}')::int is distinct from n or (r#>>'{duel,losses}')::int is distinct from i/2 then raise exception 'mirror';end if;
end loop;end loop;end $$; select 'passed' as result;rollback;
