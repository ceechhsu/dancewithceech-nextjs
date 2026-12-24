begin;set local role service_role;do $$ declare w uuid; r jsonb;begin
perform groove_inbox('wa','one','wt',0,0,0,'poll','',null,null,1,1);
perform groove_inbox('wb','two','wt',0,0,0,'wave','wa',null,null,1,1);
perform groove_inbox('wa','one','leave',0,0,0,'poll','',null,null,1,1);
w=(groove_inbox('wc','one','wt',0,0,0,'poll','',null,null,1,1)->>'wave')::uuid;
if w is null then raise exception 'lost';end if;
perform groove_inbox('wb','two','wt',0,0,0,'dismiss','',w,null,1,1);
r=groove_inbox('wc','one','wt',0,0,0,'reply','',w,null,1,1);
if r->>'wave' is not null then raise exception 'reply';end if;
r=groove_inbox('wb','two','wt',0,0,0,'poll','',null,null,1,1);
w=(r->>'waveBack')::uuid;
if w is null or r->>'wave' is not null then raise exception 'reply loop';end if;
perform groove_inbox('wb','two','wt',0,0,0,'reply','',w,null,1,1);
if groove_inbox('wc','one','wt',0,0,0,'poll','',null,null,1,1)->>'waveBack' is not null then raise exception 'loop';end if;
if groove_inbox('wb','two','wt',0,0,0,'dismiss','',w,null,1,1)->>'waveBack' is not null then raise exception 'dismiss';end if;
perform groove_inbox('wb','two','wt',0,0,0,'wave','wc',null,null,1,1);
if groove_inbox('wc','one','wt',0,0,0,'poll','',null,null,1,1)->>'wave' is null then raise exception 'new wave';end if;
end $$;rollback;
