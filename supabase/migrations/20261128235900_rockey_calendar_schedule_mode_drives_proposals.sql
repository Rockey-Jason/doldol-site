create or replace function public.rockey_calendar_propose_event(
  p_room_id uuid,
  p_target_user_id uuid,
  p_title text,
  p_notes text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_all_day boolean,
  p_category text,
  p_recurrence_frequency text,
  p_recurrence_interval integer,
  p_recurrence_weekdays smallint[],
  p_recurrence_month_day smallint,
  p_recurrence_month smallint,
  p_recurrence_until date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_locked_member_count integer;
  v_category text := coalesce(p_category, 'general');
  v_frequency text := coalesce(p_recurrence_frequency, 'none');
  v_month_day smallint := p_recurrence_month_day;
  v_month smallint := p_recurrence_month;
  v_until date := p_recurrence_until;
  v_weekdays smallint[] := coalesce(p_recurrence_weekdays, '{}'::smallint[]);
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.' using errcode = '28000';
  end if;
  if p_target_user_id is null or p_target_user_id = v_uid then
    raise exception '일정을 제안할 참여자를 선택해 주세요.' using errcode = '22023';
  end if;

  -- Lock both memberships in stable user-id order. A participant cannot leave
  -- between validation and proposal creation.
  perform m.user_id
  from public.rockey_calendar_members m
  where m.room_id = p_room_id
    and m.user_id in (v_uid, p_target_user_id)
  order by m.user_id
  for update;
  get diagnostics v_locked_member_count = row_count;

  if v_locked_member_count <> 2 then
    if not exists (
      select 1 from public.rockey_calendar_members m
      where m.room_id = p_room_id and m.user_id = v_uid
    ) then
      raise exception '이 캘린더의 참여자만 일정을 제안할 수 있습니다.' using errcode = '42501';
    end if;
    raise exception '선택한 사용자는 이 캘린더의 참여자가 아닙니다.' using errcode = '42501';
  end if;

  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 120 then
    raise exception '일정 제목은 1~120자로 입력해 주세요.' using errcode = '22023';
  end if;
  if char_length(coalesce(p_notes, '')) > 4000 then
    raise exception '메모는 4000자 이내로 입력해 주세요.' using errcode = '22023';
  end if;
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at then
    raise exception '시작과 종료 날짜 및 시간을 확인해 주세요.' using errcode = '22023';
  end if;
  if v_category not in ('general','meeting','study','game','event','deadline','birthday','memo') then
    raise exception '올바른 계획 종류를 선택해 주세요.' using errcode = '22023';
  end if;
  if v_frequency not in ('none','daily','weekly','monthly','yearly','interval_days') then
    raise exception '일정 방식을 확인해 주세요.' using errcode = '22023';
  end if;
  if coalesce(p_recurrence_interval, 1) not between 1 and 365 then
    raise exception '반복 간격은 1~365 사이여야 합니다.' using errcode = '22023';
  end if;
  if not (v_weekdays <@ array[0,1,2,3,4,5,6]::smallint[]) then
    raise exception '반복 요일을 확인해 주세요.' using errcode = '22023';
  end if;

  -- The selected schedule mode, not the category (study/birthday/deadline/etc.),
  -- controls recurrence and all-day behavior.
  if v_frequency = 'none' then
    v_month_day := null;
    v_month := null;
    v_until := null;
    v_weekdays := '{}'::smallint[];
  else
    if v_until is not null and v_until < (p_starts_at at time zone 'Asia/Seoul')::date then
      raise exception '반복 종료일은 첫 일정 날짜보다 빠를 수 없습니다.' using errcode = '22023';
    end if;
    if v_frequency <> 'weekly' then
      v_weekdays := '{}'::smallint[];
    end if;
    if v_frequency <> 'monthly' and v_frequency <> 'yearly' then
      v_month_day := null;
    end if;
    if v_frequency <> 'yearly' then
      v_month := null;
    end if;
  end if;

  insert into public.rockey_calendar_event_proposals(
    room_id, proposer_id, target_user_id, title, notes, starts_at, ends_at,
    all_day, category, recurrence_frequency, recurrence_interval,
    recurrence_weekdays, recurrence_month_day, recurrence_month, recurrence_until
  )
  values (
    p_room_id, v_uid, p_target_user_id, btrim(p_title), coalesce(p_notes, ''),
    p_starts_at, p_ends_at, coalesce(p_all_day, false), v_category, v_frequency,
    greatest(1, least(365, coalesce(p_recurrence_interval, 1))),
    v_weekdays, v_month_day, v_month, v_until
  )
  returning id into v_id;

  return v_id;
end;
$function$;

revoke all on function public.rockey_calendar_propose_event(
  uuid,uuid,text,text,timestamptz,timestamptz,boolean,text,text,integer,smallint[],smallint,smallint,date
) from public, anon;
grant execute on function public.rockey_calendar_propose_event(
  uuid,uuid,text,text,timestamptz,timestamptz,boolean,text,text,integer,smallint[],smallint,smallint,date
) to authenticated;
