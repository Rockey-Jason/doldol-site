-- Let a proposer cancel a still-pending request, and notify its target in-app.

create or replace function public.rockey_calendar_cancel_event_proposal(p_proposal_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_proposal public.rockey_calendar_event_proposals%rowtype;
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.' using errcode = '28000';
  end if;

  select * into v_proposal
  from public.rockey_calendar_event_proposals p
  where p.id = p_proposal_id
  for update;

  if not found then
    raise exception '일정 제안을 찾을 수 없습니다.' using errcode = 'P0002';
  end if;
  if v_proposal.proposer_id <> v_uid then
    raise exception '일정을 제안한 사람만 요청을 취소할 수 있습니다.' using errcode = '42501';
  end if;
  if v_proposal.status <> 'pending' then
    raise exception '처리된 일정 제안은 취소할 수 없습니다.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.rockey_calendar_members m
    where m.room_id = v_proposal.room_id and m.user_id = v_uid
  ) then
    raise exception '이 캘린더의 참여자만 제안을 취소할 수 있습니다.' using errcode = '42501';
  end if;

  update public.rockey_calendar_event_proposals
  set status = 'cancelled', responded_at = now()
  where id = p_proposal_id and status = 'pending';

  if not found then
    raise exception '일정 제안이 이미 처리되었습니다.' using errcode = '22023';
  end if;
  return true;
end;
$function$;

revoke all on function public.rockey_calendar_cancel_event_proposal(uuid) from public, anon;
grant execute on function public.rockey_calendar_cancel_event_proposal(uuid) to authenticated;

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
      select coalesce(nullif(u.name, ''), '캘린더 참여자') into v_actor_name
      from public.users u where u.user_id = new.proposer_id::text;
      v_target := new.target_user_id;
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