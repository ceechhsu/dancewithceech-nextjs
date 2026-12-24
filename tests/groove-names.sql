begin;set local role service_role; do $$declare len int; r jsonb; mid uuid; f int; i int; n int; a1 text;b1 text;begin
r=groove_name('one','init','');
if r->>'name' is distinct from groove_name('one','init','')->>'name' then raise exception 'unstable';end if;
perform groove_name('one','save','GrooveStar 27');
perform groove_name('zzz','save','Groove Star 29');
r=groove_name('two','save','groove STAR 27');
if r->'suggestions' is distinct from '["groove STAR 28","groove STAR 30","groove STAR 31"]'::jsonb then raise exception 'duplicates %',r;end if;
perform groove_name('two','save','Ceech Two');
foreach len in array array[4,8] loop foreach f in array array[1,3,5] loop
a1='a'||len||f;b1='b'||len||f;
perform groove_named(b1,'two',a1,0,0,0,'poll','',null,null,f,1,4);
r=groove_named(a1,'one',a1,1,1,0,'invite',b1,null,null,f,1,len);
mid=(r#>>'{duel,id}')::uuid;
r=groove_named(b1,'two',a1,0,0,0,'accept','',mid,null,1,1,4);
if (r#>>'{duel,bars}')::int is distinct from len or r#>>'{duel,format}' is distinct from f::text then raise exception 'format';end if;
for i in 1..f+1 loop
n=case when i=1 then 80 when i%2=0 then 95 else 60 end;
perform groove_named(b1,'two',a1,0,0,0,'score','',mid,80,f,i,4);
r=groove_named(a1,'one',a1,1,1,0,'poll','',mid,null,f,i,4);
if (r#>>'{duel,attempt}')::int is distinct from i or r#>>'{duel,theirs}' is not null then raise exception 'leak';end if;
r=groove_named(a1,'one',a1,1,1,0,'score','',mid,n,f,i,4);
if (r#>>'{duel,wins}')::int is distinct from i/2 or (r#>>'{duel,losses}')::int is distinct from (i-1)/2 or r#>>'{duel,phase}' is distinct from (case when i=f+1 then 'done' else 'play' end) then raise exception 'standings %',r;end if;
r=groove_named(a1,'one',a1,1,1,0,'score','',mid,100,f,i,4);
if r#>>'{duel,mine}' is not null then raise exception 'stale';end if;
r=groove_named(b1,'two',a1,0,0,0,'poll','',mid,null,f,i,4);
if (r#>>'{duel,bars}')::int is distinct from len or (r#>>'{duel,otherLast}')::int is distinct from n or (r#>>'{duel,losses}')::int is distinct from i/2 then raise exception 'mirror';end if;
end loop;
if r#>>'{duel,nickname}' is distinct from 'GrooveStar 27' then raise exception 'name';end if;
end loop;end loop;
perform groove_name('one','save','New Dancer');
r=groove_named(b1,'two',a1,0,0,0,'poll','',mid,null,5,1,4);
if r#>>'{duel,nickname}' is distinct from 'New Dancer' or r#>>'{duel,lifetimeLosses}' is distinct from '6' then raise exception 'lifetime %',r;end if;end $$; select 'passed' as result;rollback;
