begin;
set local role service_role;
do $$
declare p jsonb='{"zone":"city","px":0,"pz":0,"angle":0,"cmd":"poll","target":"","series":1,"attempt":1,"bars":4}';r jsonb;
begin
 perform groove_device('owner','desktop','open','{}');
 perform groove_device('owner','desktop','meet',p);
 perform groove_device('other','tablet','open','{}');
 perform groove_device('other','tablet','meet',p||'{"cmd":"invite","target":"desktop"}'::jsonb);
 if groove_device('owner','phone','open','{}')->>'conflict' is distinct from 'true' then raise exception 'missing prompt';end if;
 perform groove_device('owner','phone','switch','{}');
 foreach r in array array[groove_device('owner','desktop','meet',p),groove_device('owner','desktop','save','{}'),groove_device('owner','desktop','name','{}')] loop
 if r->>'paused' is distinct from 'true' then raise exception 'old device';end if;
 end loop;
 r=groove_device('owner','phone','meet',p);
 if r#>>'{duel,phase}' is distinct from 'invite' then raise exception 'lost invitation';end if;
 r=groove_device('owner','phone','meet',p||jsonb_build_object('cmd','accept','match_id',r#>>'{duel,id}'));
 if r#>>'{duel,phase}' is distinct from 'play' then raise exception 'accept failed';end if;
 r=groove_device('other','tablet','meet',p);
 if r#>>'{peers,0,peer}' is distinct from 'phone' or jsonb_array_length(r->'peers')<>1 then raise exception 'wrong device';end if;
 if groove_device('owner','phone','release','{}')->>'released' is distinct from 'true' then raise exception 'release';end if;
 if exists(select from groove_sessions where sid='phone') then raise exception 'ghost';end if;
 if groove_device('owner','phone2','open','{}')->>'active' is distinct from 'true' then raise exception 'rapid login';end if;
 if groove_device('owner','phone','release','{}')->>'paused' is distinct from 'true' then raise exception 'stale release';end if;
 if groove_device('owner','phone','meet',p)->>'paused' is distinct from 'true' then raise exception 'late poll';end if;
 if groove_device('owner','desktop','open','{}')->>'conflict' is distinct from 'true' then raise exception 'lost protection';end if;
 update groove_active set touched=now()-interval '21 seconds' where actor='owner';
 if groove_device('owner','desktop','open','{}')->>'active' is distinct from 'true' then raise exception 'expiry';end if;
end $$;
rollback;
