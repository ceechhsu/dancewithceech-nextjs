-- Exercise inventory and daily gifts across sign-out in disposable Postgres.
begin;
set local role service_role;
do $$
declare
 p text:=repeat('e',64); d text:=repeat('f',64); e text:=repeat('a',64);
 data jsonb:='{"passes":[0,1],"stars":[0],"points":10,"owned":[0,5],"style":{"hat":4,"outfit":17}}';
 gift jsonb; refreshed jsonb; day_key text;
begin
 perform groove_device(p,d,'open','{}');
 if groove_device(p,d,'save',jsonb_build_object('revision',0,'state',data))->>'revision' is distinct from '1' then raise exception 'initial save'; end if;
 day_key:=groove_daily(p,d,null,null,1)->>'day';
 gift:=groove_daily(p,d,0,day_key,1);
 if gift#>>'{reward,item}' is null then raise exception 'claim'; end if;
 perform groove_device(p,d,'release','{}');
 perform groove_device(p,e,'open','{}');
 if not (groove_daily(p,d,null,null,1)?'paused') then raise exception 'old session'; end if;
 refreshed:=groove_daily(p,e,null,null,1);
 if refreshed-'reward' is distinct from gift-'reward' or (select state from groove_preview_saves where player_id=p) is distinct from data then raise exception 'lost inventory'; end if;
 if groove_daily(p,e,0,day_key,1)->>'reward' is not null then raise exception 'duplicate reward'; end if;
end $$;
rollback;
