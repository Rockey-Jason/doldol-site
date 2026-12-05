
drop policy if exists rockey_calendar_events_author_or_owner_update on public.rockey_calendar_events;
create policy rockey_calendar_events_author_or_owner_update
on public.rockey_calendar_events
for update to authenticated
using (
  public.rockey_calendar_is_member(room_id)
  and (
    creator_id = (select auth.uid())
    or exists (
      select 1 from public.rockey_calendar_management_requests r
      where r.room_id = rockey_calendar_events.room_id
        and r.requester_id = (select auth.uid())
        and r.owner_id = rockey_calendar_events.creator_id
        and r.status = 'approved'
    )
  )
)
with check (
  public.rockey_calendar_is_member(room_id)
  and (
    creator_id = (select auth.uid())
    or exists (
      select 1 from public.rockey_calendar_management_requests r
      where r.room_id = rockey_calendar_events.room_id
        and r.requester_id = (select auth.uid())
        and r.owner_id = rockey_calendar_events.creator_id
        and r.status = 'approved'
    )
  )
);

drop policy if exists rockey_calendar_events_author_or_owner_delete on public.rockey_calendar_events;
create policy rockey_calendar_events_author_or_owner_delete
on public.rockey_calendar_events
for delete to authenticated
using (
  public.rockey_calendar_is_member(room_id)
  and (
    creator_id = (select auth.uid())
    or exists (
      select 1 from public.rockey_calendar_management_requests r
      where r.room_id = rockey_calendar_events.room_id
        and r.requester_id = (select auth.uid())
        and r.owner_id = rockey_calendar_events.creator_id
        and r.status = 'approved'
    )
  )
);

drop policy if exists rockey_calendar_occurrence_overrides_manager_insert
on public.rockey_calendar_event_occurrence_overrides;
create policy rockey_calendar_occurrence_overrides_manager_insert
on public.rockey_calendar_event_occurrence_overrides
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and updated_by = (select auth.uid())
  and public.rockey_calendar_is_member(room_id)
  and exists (
    select 1 from public.rockey_calendar_events e
    where e.id = rockey_calendar_event_occurrence_overrides.event_id
      and e.room_id = rockey_calendar_event_occurrence_overrides.room_id
      and (
        e.creator_id = (select auth.uid())
        or exists (
          select 1 from public.rockey_calendar_management_requests r
          where r.room_id = e.room_id
            and r.requester_id = (select auth.uid())
            and r.owner_id = e.creator_id
            and r.status = 'approved'
        )
      )
  )
);

drop policy if exists rockey_calendar_occurrence_overrides_manager_update
on public.rockey_calendar_event_occurrence_overrides;
create policy rockey_calendar_occurrence_overrides_manager_update
on public.rockey_calendar_event_occurrence_overrides
for update to authenticated
using (
  public.rockey_calendar_is_member(room_id)
  and exists (
    select 1 from public.rockey_calendar_events e
    where e.id = rockey_calendar_event_occurrence_overrides.event_id
      and e.room_id = rockey_calendar_event_occurrence_overrides.room_id
      and (
        e.creator_id = (select auth.uid())
        or exists (
          select 1 from public.rockey_calendar_management_requests r
          where r.room_id = e.room_id
            and r.requester_id = (select auth.uid())
            and r.owner_id = e.creator_id
            and r.status = 'approved'
        )
      )
  )
)
with check (
  updated_by = (select auth.uid())
  and public.rockey_calendar_is_member(room_id)
  and exists (
    select 1 from public.rockey_calendar_events e
    where e.id = rockey_calendar_event_occurrence_overrides.event_id
      and e.room_id = rockey_calendar_event_occurrence_overrides.room_id
      and (
        e.creator_id = (select auth.uid())
        or exists (
          select 1 from public.rockey_calendar_management_requests r
          where r.room_id = e.room_id
            and r.requester_id = (select auth.uid())
            and r.owner_id = e.creator_id
            and r.status = 'approved'
        )
      )
  )
);

drop policy if exists rockey_calendar_occurrence_overrides_manager_delete
on public.rockey_calendar_event_occurrence_overrides;
create policy rockey_calendar_occurrence_overrides_manager_delete
on public.rockey_calendar_event_occurrence_overrides
for delete to authenticated
using (
  public.rockey_calendar_is_member(room_id)
  and exists (
    select 1 from public.rockey_calendar_events e
    where e.id = rockey_calendar_event_occurrence_overrides.event_id
      and e.room_id = rockey_calendar_event_occurrence_overrides.room_id
      and (
        e.creator_id = (select auth.uid())
        or exists (
          select 1 from public.rockey_calendar_management_requests r
          where r.room_id = e.room_id
            and r.requester_id = (select auth.uid())
            and r.owner_id = e.creator_id
            and r.status = 'approved'
        )
      )
  )
);
