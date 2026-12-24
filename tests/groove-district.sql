begin;set local role service_role; do $$ declare r jsonb; m uuid; n uuid; w uuid; i int; begin
for i in 1..4 loop
perform groove_name('mock'||i,'save','TestDancer '||i);
perform groove_district('sim'||i,'mock'||i,'sandbox',i,0,0,'poll','',null,null,1,1,4);
end loop;
r=groove_district('sim1','mock1','sandbox',1,0,0,'wave','sim3',null,null,1,1,4);
if jsonb_array_length(r->'peers')<>3 then raise exception 'roster';end if;
r=groove_district('sim2','mock2','sandbox',2,0,0,'poll','',null,null,1,1,4);
if r->>'wave' is not null then raise exception 'misrouted';end if;
r=groove_district('sim3','mock3','sandbox',3,0,0,'poll','',null,null,1,1,4);
if r#>>'{greeting,name}' is distinct from 'TestDancer 1' then raise exception 'sender';end if;
w=(r->>'wave')::uuid;
perform groove_district('sim3','mock3','sandbox',3,0,0,'reply','',w,null,1,1,4);
r=groove_district('sim1','mock1','sandbox',1,0,0,'invite','sim3',null,null,1,1,4);
if r->>'waveBack' is null or r#>>'{duel,nickname}' is distinct from 'TestDancer 3' then raise exception 'target';end if;
m=(r#>>'{duel,id}')::uuid;
begin
perform groove_district('sim2','mock2','sandbox',2,0,0,'invite','sim3',null,null,1,1,4);
raise exception 'busy failed';
exception when raise_exception then if sqlerrm<>'unavailable' then raise;end if;end;
r=groove_district('sim2','mock2','sandbox',2,0,0,'invite','sim4',null,null,3,1,8);
n=(r#>>'{duel,id}')::uuid;
perform groove_district('sim3','mock3','sandbox',3,0,0,'accept','',m,null,1,1,4);
perform groove_district('sim4','mock4','sandbox',4,0,0,'accept','',n,null,1,1,4);
perform groove_district('sim1','mock1','sandbox',1,0,0,'score','',m,80,1,1,4);
r=groove_district('sim3','mock3','sandbox',3,0,0,'score','',m,90,1,1,4);
if r#>>'{duel,lifetimeWins}' is distinct from '1' then raise exception 'wins';end if;
r=groove_district('sim2','mock2','sandbox',2,0,0,'poll','',null,null,1,1,4);
if r#>>'{duel,id}' is distinct from n::text or r#>>'{duel,lifetimeWins}' is distinct from '0' or r#>>'{duel,bars}' is distinct from '8' then raise exception 'isolation';end if;
perform groove_district('sim3','mock3','other',3,0,0,'poll','',null,null,1,1,4);
perform groove_district('sim4','mock4','leave',4,0,0,'poll','',null,null,1,1,4);
perform groove_district('sim22','mock2','sandbox',8,0,0,'poll','',null,null,1,1,4);
r=groove_district('sim1','mock1','sandbox',1,0,0,'poll','',null,null,1,1,4);
if jsonb_array_length(r->'peers')<>1 then raise exception 'leave or duplicate';end if;
begin
perform groove_district('sim1','mock1','sandbox',1,0,0,'wave','sim3',null,null,1,1,4);
raise exception 'room failed';
exception when raise_exception then if sqlerrm<>'unavailable' then raise;end if;end;
end $$;select 'passed' as result;rollback;
