drop policy if exists rockey_calendar_events_author_or_owner_delete
on public.rockey_calendar_events;
revoke delete on table public.rockey_calendar_events from public, anon, authenticated;