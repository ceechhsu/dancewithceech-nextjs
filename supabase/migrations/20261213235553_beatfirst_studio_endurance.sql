-- One atomic change preserves the first twelve levels' limits and history.
-- Each beat has at most two tap targets, including the offbeat.
alter table public.beatfirst_studio_attempts
  drop constraint beatfirst_studio_attempts_level_id_check,
  drop constraint beatfirst_studio_attempts_total_check,
  add constraint beatfirst_studio_attempts_level_id_check
    check (level_id between 1 and 24),
  add constraint beatfirst_studio_attempts_total_check
    check (total between 1 and case when level_id <= 12 then 32 else 64 end);
