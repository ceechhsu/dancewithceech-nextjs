-- Only prune temporary presence links whose guest session already expired.
-- Receipts and claimed gifts remain in groove_welcome_gifts.
delete from public.groove_welcome_visitors v
where not exists (select 1 from public.groove_guests g where g.actor=v.actor);

alter table public.groove_welcome_visitors
  add constraint groove_welcome_visitors_guest_fk
  foreign key (actor) references public.groove_guests(actor) on delete cascade;
