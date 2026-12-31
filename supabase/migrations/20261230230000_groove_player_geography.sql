-- Approximate network location per activity segment. Existing segments stay unknown.
-- Inherit the activity table's service-only grants, RLS, and 61-day retention.
alter table public.groove_activity
 add column country_code text,
 add column region text,
 add column city text;

create function public.groove_track_geo(
 who text, device text, visitor text, session_key uuid, bucket uuid,
 sequence_no int, elapsed int, stats jsonb, previous_guest uuid,
 geo_country text, geo_region text, geo_city text
) returns void language plpgsql security invoker set search_path=public as $$
declare
 is_guest boolean:=who like 'guest:%';
 display_name text;
 country text:=upper(btrim(geo_country));
 -- Assigned ISO 3166-1 alpha-2 codes. Unknown and proxy sentinels are not locations.
 countries constant text[]:=string_to_array(
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE '
  'BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD '
  'CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM '
  'DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF '
  'GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU '
  'ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN '
  'KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME '
  'MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA '
  'NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM '
  'PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI '
  'SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK '
  'TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI '
  'VN VU WF WS YE YT ZA ZM ZW',' ');
 -- Reject controls, URLs, email, IP addresses and coordinate pairs. Allow numeric region codes.
 unsafe_label constant text:='[[:cntrl:]<>@:/%,]|[0-9][.]|[.][0-9]';
begin
 if is_guest then
  if visitor is null then return; end if;
  select nickname into display_name from groove_guests where actor=who;
 else
  -- Keep ownership stable through the upsert, including during a device switch.
  perform 1 from groove_active where actor=who and sid=device and sid<>'' for share;
  if not found then return; end if;
  select nickname into display_name from groove_names where actor=who;
  if previous_guest is not null then
   update groove_activity set converted=true where guest and visit=previous_guest
    and updated>=now()-interval '30 minutes' and not converted;
  end if;
 end if;

 if country=any(countries) then
  geo_region:=nullif(btrim(geo_region),'');
  geo_city:=nullif(btrim(geo_city),'');
  if length(geo_region)>80 or geo_region~unsafe_label then geo_region:=null; end if;
  if length(geo_city)>80 or geo_city~unsafe_label then geo_city:=null; end if;
 else
  country:=null;
  geo_region:=null;
  geo_city:=null;
 end if;

 insert into groove_activity as a(segment,person,visit,guest,label,seq,active_ms,counters,country_code,region,city)
 values(bucket,case when is_guest then visitor else who end,session_key,is_guest,display_name,sequence_no,elapsed,stats,country,geo_region,geo_city)
 on conflict(segment) do update set
  updated=now(),seq=excluded.seq,active_ms=greatest(a.active_ms,excluded.active_ms),
  counters=excluded.counters,label=coalesce(excluded.label,a.label),
  -- Pin the first valid location as a unit. Never mix places across heartbeats.
  country_code=coalesce(a.country_code,excluded.country_code),
  region=case when a.country_code is null then excluded.region else a.region end,
  city=case when a.country_code is null then excluded.city else a.city end
 where a.person=excluded.person and a.visit=excluded.visit and a.seq<excluded.seq and a.guest=excluded.guest;
 if sequence_no=1 then delete from groove_activity where started<now()-interval '61 days'; end if;
end $$;
revoke all on function public.groove_track_geo(text,text,text,uuid,uuid,int,int,jsonb,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.groove_track_geo(text,text,text,uuid,uuid,int,int,jsonb,uuid,text,text,text) to service_role;

-- Older servers retain the same signature and write path during rollout.
create or replace function public.groove_track(
 who text, device text, visitor text, session_key uuid, bucket uuid,
 sequence_no int, elapsed int, stats jsonb, previous_guest uuid
) returns void language sql security invoker set search_path=public as $$
 select public.groove_track_geo(who,device,visitor,session_key,bucket,sequence_no,elapsed,stats,previous_guest,null,null,null)
$$;
