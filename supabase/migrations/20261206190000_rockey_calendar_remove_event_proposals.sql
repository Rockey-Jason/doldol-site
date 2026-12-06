CREATE OR REPLACE FUNCTION public.rockey_calendar_leave_room(p_room_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_successor uuid;
  v_room_owner uuid;
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.' using errcode = '28000';
  end if;

  select m.role into v_role
  from public.rockey_calendar_members m
  where m.room_id = p_room_id and m.user_id = v_uid
  for update;

  if v_role is null then
    raise exception '이 캘린더의 참여자가 아닙니다.' using errcode = '42501';
  end if;

  if v_role = 'owner' then
    select r.owner_id into v_room_owner
    from public.rockey_calendar_rooms r
    where r.id = p_room_id
    for update;

    if v_room_owner is distinct from v_uid then
      raise exception '방 소유자 정보를 확인할 수 없습니다. 새로고침 후 다시 시도해 주세요.' using errcode = '23514';
    end if;

    select m.user_id into v_successor
    from public.rockey_calendar_members m
    where m.room_id = p_room_id and m.user_id <> v_uid
    order by m.joined_at asc, m.user_id asc
    limit 1
    for update;

    if v_successor is null then
      delete from public.rockey_calendar_rooms where id = p_room_id;
      return true;
    end if;

    update public.rockey_calendar_rooms
    set owner_id = v_successor
    where id = p_room_id and owner_id = v_uid;

    update public.rockey_calendar_members
    set role = 'member'
    where room_id = p_room_id and user_id = v_uid;

    update public.rockey_calendar_members
    set role = 'owner'
    where room_id = p_room_id and user_id = v_successor;

    insert into public.dori_notifications(
      user_id, category, title, body, target_url, metadata, dedupe_key
    )
    values (
      v_successor, 'system', '공유 캘린더 방장이 변경됐어요',
      '기존 방장이 나가면서 회원님이 "' ||
        (select r.name from public.rockey_calendar_rooms r where r.id = p_room_id) ||
        '" 캘린더의 새 방장이 되었어요.',
      './rockey-calendar.html?room=' || p_room_id::text,
      jsonb_build_object('kind','calendar_owner_changed','room_id',p_room_id,'previous_owner',v_uid),
      'calendar-owner-change:' || p_room_id::text || ':' || v_uid::text
    )
    on conflict (user_id, dedupe_key) do nothing;
  end if;

  delete from public.rockey_calendar_members
  where room_id = p_room_id and user_id = v_uid;

  return true;
end;
$function$;

DROP TABLE IF EXISTS public.rockey_calendar_event_proposals CASCADE;
DROP FUNCTION IF EXISTS public.rockey_calendar_cancel_event_proposal(uuid);
DROP FUNCTION IF EXISTS public.rockey_calendar_propose_event(uuid, uuid, text, text, timestamptz, timestamptz, boolean, text, text, integer, smallint[], smallint, smallint, date);
DROP FUNCTION IF EXISTS public.rockey_calendar_respond_event_proposal(uuid, boolean);
DROP FUNCTION IF EXISTS public.rockey_calendar_notify_event_proposal();
