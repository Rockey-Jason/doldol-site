alter table public.rockey_calendar_events
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references auth.users(id) on delete set null;

create index if not exists rockey_calendar_events_active_room_start_idx
  on public.rockey_calendar_events(room_id, starts_at)
  where deleted_at is null;
create index if not exists rockey_calendar_events_trash_room_deleted_idx
  on public.rockey_calendar_events(room_id, deleted_at desc)
  where deleted_at is not null;

create or replace function public.rockey_calendar_track_event_deletion_actor()
returns trigger language plpgsql set search_path = ''
as $function$
begin
  if new.deleted_at is distinct from old.deleted_at then
    if new.deleted_at is null then new.deleted_by := null;
    else new.deleted_by := auth.uid();
    end if;
  elsif new.deleted_by is distinct from old.deleted_by then
    raise exception '삭제한 사용자 정보는 임의로 변경할 수 없습니다.' using errcode = '42501';
  end if;
  return new;
end;
$function$;
drop trigger if exists rockey_calendar_track_event_deletion_actor on public.rockey_calendar_events;
create trigger rockey_calendar_track_event_deletion_actor
before update on public.rockey_calendar_events
for each row execute function public.rockey_calendar_track_event_deletion_actor();

create or replace function public.rockey_calendar_soft_delete_events(p_room_id uuid,p_event_ids uuid[])
returns integer language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid:=auth.uid();v_count integer;v_unique_count integer;
begin
  if v_uid is null then raise exception '로그인이 필요합니다.' using errcode='28000'; end if;
  if p_room_id is null or not public.rockey_calendar_is_member(p_room_id) then
    raise exception '공유 캘린더 참여자만 일정을 삭제할 수 있습니다.' using errcode='42501';
  end if;
  if p_event_ids is null or cardinality(p_event_ids) not between 1 and 100 then
    raise exception '한 번에 1~100개의 일정만 선택할 수 있습니다.' using errcode='22023';
  end if;
  select count(distinct event_id) into v_unique_count from unnest(p_event_ids) as selected(event_id);
  if v_unique_count<>cardinality(p_event_ids) then raise exception '중복으로 선택된 일정이 있습니다.' using errcode='22023'; end if;
  perform e.id from public.rockey_calendar_events e
  where e.room_id=p_room_id and e.id=any(p_event_ids) order by e.id for update;
  get diagnostics v_count=row_count;
  if v_count<>cardinality(p_event_ids) then raise exception '선택한 일정 중 일부를 찾을 수 없습니다.' using errcode='P0002'; end if;
  perform r.id from public.rockey_calendar_management_requests r
  where r.room_id=p_room_id and r.requester_id=v_uid and r.status='approved'
    and r.owner_id in (select e.creator_id from public.rockey_calendar_events e where e.room_id=p_room_id and e.id=any(p_event_ids))
  order by r.id for share;
  if exists (
    select 1 from public.rockey_calendar_events e
    where e.room_id=p_room_id and e.id=any(p_event_ids)
      and (e.deleted_at is not null or (e.creator_id<>v_uid and not exists (
        select 1 from public.rockey_calendar_management_requests r
        where r.room_id=e.room_id and r.requester_id=v_uid and r.owner_id=e.creator_id and r.status='approved'
      )))
  ) then raise exception '선택한 일정 중 이미 삭제되었거나 관리 권한이 없는 일정이 있습니다.' using errcode='42501'; end if;
  update public.rockey_calendar_events set deleted_at=clock_timestamp(),deleted_by=v_uid
  where room_id=p_room_id and id=any(p_event_ids) and deleted_at is null;
  get diagnostics v_count=row_count;
  if v_count<>cardinality(p_event_ids) then raise exception '모든 일정을 삭제하지 못했습니다. 새로고침 후 다시 시도해 주세요.' using errcode='P0001'; end if;
  return v_count;
end;
$function$;

create or replace function public.rockey_calendar_restore_event(p_room_id uuid,p_event_id uuid)
returns void language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid:=auth.uid();v_event public.rockey_calendar_events%rowtype;
begin
  if v_uid is null then raise exception '로그인이 필요합니다.' using errcode='28000'; end if;
  if p_room_id is null or p_event_id is null or not public.rockey_calendar_is_member(p_room_id) then
    raise exception '공유 캘린더 참여 권한을 확인해 주세요.' using errcode='42501';
  end if;
  select e.* into v_event from public.rockey_calendar_events e
  where e.room_id=p_room_id and e.id=p_event_id for update;
  if not found then raise exception '복구할 일정을 찾을 수 없습니다.' using errcode='P0002'; end if;
  if v_event.deleted_at is null then raise exception '이미 복구된 일정입니다.' using errcode='P0001'; end if;
  perform r.id from public.rockey_calendar_management_requests r
  where r.room_id=p_room_id and r.requester_id=v_uid and r.owner_id=v_event.creator_id and r.status='approved'
  for share;
  if v_event.creator_id<>v_uid and not exists (
    select 1 from public.rockey_calendar_management_requests r
    where r.room_id=p_room_id and r.requester_id=v_uid and r.owner_id=v_event.creator_id and r.status='approved'
  ) then raise exception '일정 소유자 또는 승인된 관리 권한이 있는 사람만 복구할 수 있습니다.' using errcode='42501'; end if;
  update public.rockey_calendar_events set deleted_at=null,deleted_by=null where id=p_event_id and room_id=p_room_id;
end;
$function$;

revoke all on function public.rockey_calendar_soft_delete_events(uuid,uuid[]) from public,anon;
revoke all on function public.rockey_calendar_restore_event(uuid,uuid) from public,anon;
grant execute on function public.rockey_calendar_soft_delete_events(uuid,uuid[]) to authenticated;
grant execute on function public.rockey_calendar_restore_event(uuid,uuid[]) to authenticated;

create or replace function public.rockey_calendar_events_for_range(p_room_id uuid,p_from date,p_to_exclusive date)
returns setof public.rockey_calendar_events language sql stable set search_path = ''
as $function$
  select e.* from public.rockey_calendar_events e
  where e.room_id=p_room_id and e.deleted_at is null
    and public.rockey_calendar_is_member(p_room_id)
    and p_from is not null and p_to_exclusive is not null and p_to_exclusive>p_from
    and e.starts_at<(p_to_exclusive::timestamp at time zone 'Asia/Seoul')
    and (
      e.ends_at >= (p_from::timestamp at time zone 'Asia/Seoul')
      or (e.recurrence_frequency<>'none' and (e.recurrence_until is null or e.recurrence_until>=(p_from-366)))
    )
  order by e.starts_at asc;
$function$;
