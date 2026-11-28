create or replace function public.rockey_calendar_events_for_range(
  p_room_id uuid,
  p_from date,
  p_to_exclusive date
)
returns setof public.rockey_calendar_events
language sql
stable
set search_path = ''
as $function$
  select e.*
  from public.rockey_calendar_events e
  where e.room_id = p_room_id
    and public.rockey_calendar_is_member(p_room_id)
    and p_from is not null
    and p_to_exclusive is not null
    and p_to_exclusive > p_from
    and e.starts_at < (p_to_exclusive::timestamp at time zone 'Asia/Seoul')
    and (
      e.ends_at >= (p_from::timestamp at time zone 'Asia/Seoul')
      or (
        e.recurrence_frequency <> 'none'
        and (
          e.recurrence_until is null
          or e.recurrence_until >= (p_from - 366)
        )
      )
    )
  order by e.starts_at asc;
$function$;

comment on function public.rockey_calendar_events_for_range(uuid,date,date)
is 'Returns events visible in a requested Seoul-date range, including recurring series whose last possible occurrence may overlap the range within the calendar recurrence scan horizon.';
