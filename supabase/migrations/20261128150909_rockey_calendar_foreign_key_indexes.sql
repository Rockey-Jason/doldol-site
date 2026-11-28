-- Add covering indexes for calendar foreign keys used by room and collaboration flows.
create index if not exists rockey_calendar_event_comments_user_idx
  on public.rockey_calendar_event_comments(user_id);

create index if not exists rockey_calendar_occurrence_overrides_created_by_idx
  on public.rockey_calendar_event_occurrence_overrides(created_by);

create index if not exists rockey_calendar_occurrence_overrides_updated_by_idx
  on public.rockey_calendar_event_occurrence_overrides(updated_by);

create index if not exists rockey_calendar_event_proposals_accepted_event_idx
  on public.rockey_calendar_event_proposals(accepted_event_id)
  where accepted_event_id is not null;

create index if not exists rockey_calendar_events_proposed_by_idx
  on public.rockey_calendar_events(proposed_by)
  where proposed_by is not null;

create index if not exists rockey_calendar_invites_invited_by_idx
  on public.rockey_calendar_invites(invited_by);

create index if not exists rockey_calendar_rooms_owner_id_idx
  on public.rockey_calendar_rooms(owner_id);
