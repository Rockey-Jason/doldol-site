-- Notify the remaining collaborator when a pending proposal is cancelled by leaving a room.
create or replace function public.rockey_calendar_notify_event_proposal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room_name text;
  v_actor_name text;
  v_title text;
  v_body text;
  v_target uuid;
  v_key text;
  v_actor uuid := auth.uid();
begin
  select r.name into v_room_name
  from public.rockey_calendar_rooms r
  where r.id = new.room_id;

  if tg_op = 'INSERT' then
    select coalesce(nullif(u.name, ''), '캘린더 참여자') into v_actor_name
    from public.users u where u.user_id = new.proposer_id::text;
    v_target := new.target_user_id;
    v_title := '공유 캘린더 일정 제안';
    v_body := coalesce(v_actor_name, '캘린더 참여자') || '님이 "' ||
      coalesce(v_room_name, '공유 캘린더') || '"에 회원님의 일정 등록을 제안했어요: ' || new.title;
    v_key := 'calendar-event-proposal:' || new.id::text;
  elsif old.status = 'pending' and new.status in ('accepted','declined','cancelled') then
    if new.status = 'cancelled' then
      if v_actor = new.target_user_id then
        v_target := new.proposer_id;
      else
        v_target := new.target_user_id;
      end if;

      if v_actor = new.proposer_id then
        select coalesce(nullif(u.name, ''), '캘린더 참여자') into v_actor_name
        from public.users u where u.user_id = new.proposer_id::text;
      elsif v_actor = new.target_user_id then
        select coalesce(nullif(u.name, ''), '캘린더 참여자') into v_actor_name
        from public.users u where u.user_id = new.target_user_id::text;
      else
        v_actor_name := '캘린더 관리자';
      end if;

      if v_target is null or v_target = v_actor then
        return new;
      end if;

      v_title := '일정 제안이 취소됐어요';
      v_body := coalesce(v_actor_name, '캘린더 참여자') || '님이 "' ||
        coalesce(v_room_name, '공유 캘린더') || '"의 일정 제안을 취소했어요: ' || new.title;
    else
      select coalesce(nullif(u.name, ''), '캘린더 참여자') into v_actor_name
      from public.users u where u.user_id = new.target_user_id::text;
      v_target := new.proposer_id;
      v_title := case when new.status = 'accepted'
        then '일정 제안이 승인됐어요' else '일정 제안이 거절됐어요' end;
      v_body := coalesce(v_actor_name, '캘린더 참여자') || '님이 "' ||
        coalesce(v_room_name, '공유 캘린더') || '"의 일정 제안을 ' ||
        case when new.status = 'accepted' then '승인했어요: ' else '거절했어요: ' end ||
        new.title;
    end if;
    v_key := 'calendar-event-proposal-response:' || new.id::text || ':' || new.status;
  else
    return new;
  end if;

  insert into public.dori_notifications(
    user_id, category, title, body, target_url, metadata, dedupe_key
  )
  values (
    v_target, 'system', v_title, v_body,
    './rockey-calendar.html?room=' || new.room_id::text || '&proposals=1',
    jsonb_build_object(
      'kind', 'calendar_event_proposal',
      'proposal_id', new.id,
      'room_id', new.room_id,
      'status', new.status,
      'accepted_event_id', new.accepted_event_id
    ),
    v_key
  )
  on conflict (user_id, dedupe_key) do nothing;

  return new;
end;
$function$;

revoke all on function public.rockey_calendar_notify_event_proposal() from public, anon, authenticated;