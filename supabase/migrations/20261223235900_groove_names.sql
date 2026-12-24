create table groove_names(actor text primary key, nickname text not null check(nickname ~ '^[A-Za-z][A-Za-z0-9 ]{2,19}$'), canonical text generated always as (lower(replace(nickname,' ',''))) stored unique);
create table groove_results(battle uuid primary key,winner text not null,loser text not null,format_size int, bars int,won int,lost int,finished timestamptz default now());
create index on groove_results(winner,loser);
alter table groove_names enable row level security;
alter table groove_results enable row level security;
revoke all on groove_names,groove_results from public,anon,authenticated;
grant select,insert,update on groove_names,groove_results to service_role;
alter table groove_duels add column actor_a text,add column actor_b text;
create function groove_record() returns trigger language plpgsql set search_path=public as $$
begin
if tg_op='INSERT' then
 new.actor_a=(select actor from groove_sessions where sid=new.a);
 new.actor_b=(select actor from groove_sessions where sid=new.b);
elsif new.phase='done' and old.phase='play' and new.actor_a<>new.actor_b then
 insert into groove_results(battle,winner,loser,format_size,bars,won,lost) values(new.id,
 case when new.wins_a>new.wins_b then new.actor_a else new.actor_b end,
 case when new.wins_a>new.wins_b then new.actor_b else new.actor_a end,new.format_size,new.round_bars,greatest(new.wins_a,new.wins_b),least(new.wins_a,new.wins_b)) on conflict do nothing;
end if;
return new;
end $$;
create trigger groove_record before insert or update of phase on groove_duels for each row execute function groove_record();
create function groove_name(who text, action text, wanted text) returns jsonb language plpgsql set search_path=public as $$
declare nm text; base text; num text; candidate text; opts text[]:='{}'; i int; fresh boolean=false;
begin
if action='init' then
 for i in 1..50 loop
 select nickname into nm from groove_names where actor=who;
 exit when found;
 nm=(array['Groove','Funky','Disco','Rhythm','Neon','Soul','Velvet','Sonic'])[1+floor(random()*8)::int]||(array['Star','Wave','Fox','Beat','Spin','Pop','Flash','Jam'])[1+floor(random()*8)::int]||' '||(10+floor(random()*990)::int);
 insert into groove_names(actor,nickname) values(who,nm) on conflict do nothing;
 if found then fresh=true;exit;end if;
 nm=null;
 end loop;
 if nm is null then raise exception 'retry';end if;
 return jsonb_build_object('name',nm,'fresh',fresh);
end if;
nm=regexp_replace(trim(wanted),' +',' ','g');
if nm is null or nm !~ '^[A-Za-z][A-Za-z0-9 ]{2,19}$' or action not in ('check','save') then return jsonb_build_object('invalid',true);end if;
if action='save' then
 begin
 insert into groove_names(actor,nickname) values(who,nm) on conflict(actor) do update set nickname=excluded.nickname;
 return jsonb_build_object('name',nm);
 exception when unique_violation then null;end;
elsif not exists(select 1 from groove_names where actor<>who and canonical=lower(replace(nm,' ',''))) then return jsonb_build_object('name',nm);end if;
base=rtrim(regexp_replace(nm,'[0-9]+$',''));
for i in 1..1000 loop
 num=(coalesce(substring(nm from '[0-9]+$')::numeric,0)+i)::text;
 if length(num)>16 then num=i::text;end if;
 candidate=rtrim(left(base,19-length(num)))||' '||num;
 if not exists(select 1 from groove_names where canonical=lower(replace(candidate,' ',''))) then opts=array_append(opts,candidate);end if;
 exit when cardinality(opts)=3;
end loop;
return jsonb_build_object('taken',true,'suggestions',opts);
end $$;
create function groove_named(token text,player text,zone text,px real,pz real,angle real,cmd text,target text,match_id uuid,pts int,series int,attempt int,bars int)
returns jsonb language plpgsql set search_path=public as $$
declare payload jsonb; rival text; nm text; stats jsonb;
begin
payload=groove_inbox(token,player,zone,px,pz,angle,cmd,target,match_id,pts,series,attempt,bars);
if payload#>>'{peer,peer}' is not null then
 select nickname into nm from groove_sessions join groove_names using(actor) where left(sid,16)=payload#>>'{peer,peer}';
 payload=jsonb_set(payload,'{peer,nickname}',to_jsonb(coalesce(nm,'Dancer')));
end if;
if payload#>>'{duel,id}' is not null then
 select case when a=token then actor_b else actor_a end into rival from groove_duels where id=(payload#>>'{duel,id}')::uuid and token in(a,b);
 select nickname into nm from groove_names where actor=rival;
 select jsonb_build_object('nickname',coalesce(nm,'Dancer'),'lifetimeWins',count(*) filter(where winner=player),'lifetimeLosses',count(*) filter(where loser=player)) into stats from groove_results where (winner=player and loser=rival) or (winner=rival and loser=player);
 payload=jsonb_set(payload,'{duel}',(payload->'duel')||stats);
end if;
return payload;
end $$;
revoke all on function groove_record(),groove_name(text,text,text),groove_named(text,text,text,real,real,real,text,text,uuid,int,int,int,int) from public,anon,authenticated;
grant execute on function groove_name(text,text,text),groove_named(text,text,text,real,real,real,text,text,uuid,int,int,int,int) to service_role;
