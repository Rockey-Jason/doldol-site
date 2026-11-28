-- Keep occurrence override mutations inside the exact room referenced by the base event.
drop policy if exists rockey_calendar_occurrence_overrides_manager_insert
  on public.rockey_calendar_event_occurrence_overrides;
create policy rockey_calendar_occurrence_overrides_manager_insert
  on public.rockey_calendar_event_occurrence_overrides
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and updated_by = (select auth.uid())
    and public.rockey_calendar_is_member(public.rockey_calendar_event_occurrence_overrides.room_id)
    and exists (
      select 1 from public.rockey_calendar_events e
      where e.id = public.rockey_calendar_event_occurrence_overrides.event_id
        and e.room_id = public.rockey_calendar_event_occurrence_overrides.room_id
        and (e.creator_id = (select auth.uid()) or public.rockey_calendar_is_owner(e.room_id))
    )
  );

drop policy if exists rockey_calendar_occurrence_overrides_manager_update
  on public.rockey_calendar_event_occurrence_overrides;
create policy rockey_calendar_occurrence_overrides_manager_update
  on public.rockey_calendar_event_occurrence_overrides
  for update to authenticated
  using (
    public.rockey_calendar_is_member(public.rockey_calendar_event_occurrence_overrides.room_id)
    and exists (
      select 1 from public.rockey_calendar_events e
      where e.id = public.rockey_calendar_event_occurrence_overrides.event_id
        and e.room_id = public.rockey_calendar_event_occurrence_overrides.room_id
        and (e.creator_id = (select auth.uid()) or public.rockey_calendar_is_owner(e.room_id))
    )
  )
  with check (
    updated_by = (select auth.uid())
    and public.rockey_calendar_is_member(public.rockey_calendar_event_occurrence_overrides.room_id)
    and exists (
      select 1 from public.rockey_calendar_events e
      where e.id = public.rockey_calendar_event_occurrence_overrides.event_id
        and e.room_id = public.rockey_calendar_event_occurrence_overrides.room_id
        and (e.creator_id = (select auth.uid()) or public.rockey_calendar_is_owner(e.room_id))
    )
  );

drop policy if exists rockey_calendar_occurrence_overrides_manager_delete
  on public.rockey_calendar_event_occurrence_overrides;
create policy rockey_calendar_occurrence_overrides_manager_delete
  on public.rockey_calendar_event_occurrence_overrides
  for delete to authenticated
  using (
    public.rockey_calendar_is_member(public.rockey_calendar_event_occurrence_overrides.room_id)
    and exists (
      select 1 from public.rockey_calendar_events e
      where e.id = public.rockey_calendar_event_occurrence_overrides.event_id
        and e.room_id = public.rockey_calendar_event_occurrence_overrides.room_id
        and (e.creator_id = (select auth.uid()) or public.rockey_calendar_is_owner(e.room_id))
    )
  );