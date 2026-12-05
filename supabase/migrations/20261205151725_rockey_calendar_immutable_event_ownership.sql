create or replace function public.rockey_calendar_keep_event_owner_immutable()
returns trigger language plpgsql set search_path = ''
as $function$
begin
 if new.room_id is distinct from old.room_id or new.creator_id is distinct from old.creator_id then
  raise exception '일정 소유자와 소속 캘린더는 변경할 수 없습니다.' using errcode='42501';
 end if;
 return new;
end;
$function$;
drop trigger if exists rockey_calendar_event_owner_immutable on public.rockey_calendar_events;
create trigger rockey_calendar_event_owner_immutable before update on public.rockey_calendar_events
for each row execute function public.rockey_calendar_keep_event_owner_immutable();

create or replace function public.rockey_calendar_keep_override_identity_immutable()
returns trigger language plpgsql set search_path = ''
as $function$
begin
 if new.room_id is distinct from old.room_id or new.event_id is distinct from old.event_id or new.created_by is distinct from old.created_by then
  raise exception '반복 일정 예외 항목의 원본과 작성자는 변경할 수 없습니다.' using errcode='42501';
 end if;
 return new;
end;
$function$;
drop trigger if exists rockey_calendar_override_identity_immutable on public.rockey_calendar_event_occurrence_overrides;
create trigger rockey_calendar_override_identity_immutable before update on public.rockey_calendar_event_occurrence_overrides
for each row execute function public.rockey_calendar_keep_override_identity_immutable();
