-- ROCKEY Shared Calendar: member leave, consent-based event proposals, and notification flow.
alter table public.rockey_calendar_events
  add column if not exists proposed_by uuid references auth.users(id) on delete set null;

create table if not exists public.rockey_calendar_event_proposals (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rockey_calendar_rooms(id) on delete cascade,
  proposer_id uuid not null references auth.users(id) on delete cascade,
  target_user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  notes text not null default '' check (char_length(notes) <= 4000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  category text not null default 'general'
    check (category in ('general','meeting','study','game','event','deadline','birthday','memo')),
  recurrence_frequency text not null default 'none'
    check (recurrence_frequency in ('none','daily','weekly','monthly','yearly','interval_days')),
  recurrence_interval integer not null default 1 check (recurrence_interval between 1 and 365),
  recurrence_weekdays smallint[] not null default '{}',
  recurrence_month_day smallint check (recurrence_month_day is null or recurrence_month_day between 1 and 31),
  recurrence_month smallint check (recurrence_month is null or recurrence_month between 1 and 12),
  recurrence_until date,
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  accepted_event_id uuid references public.rockey_calendar_events(id) on delete set null,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint rockey_calendar_proposal_valid_range check (ends_at > starts_at),
  constraint rockey_calendar_proposal_not_self check (proposer_id <> target_user_id),
  constraint rockey_calendar_proposal_weekdays check (recurrence_weekdays <@ array[0,1,2,3,4,5,6]::smallint[])
);

create index if not exists rockey_calendar_event_proposals_room_created_idx
  on public.rockey_calendar_event_proposals(room_id, created_at desc);
create index if not exists rockey_calendar_event_proposals_target_status_idx
  on public.rockey_calendar_event_proposals(target_user_id, status, created_at desc);
create index if not exists rockey_calendar_event_proposals_proposer_status_idx
  on public.rockey_calendar_event_proposals(proposer_id, status, created_at desc);

alter table public.rockey_calendar_event_proposals enable row level security;
revoke all on public.rockey_calendar_event_proposals from public, anon, authenticated;
grant select, insert on public.rockey_calendar_event_proposals to authenticated;

drop policy if exists rockey_calendar_event_proposals_involved_read
  on public.rockey_calendar_event_proposals;
create policy rockey_calendar_event_proposals_involved_read
  on public.rockey_calendar_event_proposals
  for select to authenticated
  using (
    public.rockey_calendar_is_member(room_id)
    and (proposer_id = (select auth.uid()) or target_user_id = (select auth.uid()))
  );

drop policy if exists rockey_calendar_event_proposals_member_insert
  on public.rockey_calendar_event_proposals;
create policy rockey_calendar_event_proposals_member_insert
  on public.rockey_calendar_event_proposals
  for insert to authenticated
  with check (
    proposer_id = (select auth.uid())
    and proposer_id <> target_user_id
    and public.rockey_calendar_is_member(room_id)
    and exists (
      select 1
      from public.rockey_calendar_members target_member
      where target_member.room_id = rockey_calendar_event_proposals.room_id
        and target_member.user_id = rockey_calendar_event_proposals.target_user_id
    )
  );

-- A regular member may leave only their own room membership. Owners must close their room instead.
create or replace function public.rockey_calendar_leave_room(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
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
    raise exception '방 소유자는 방을 나갈 수 없습니다. 소유자 권한으로 방을 관리해 주세요.' using errcode = '42501';
  end if;

  update public.rockey_calendar_event_proposals
  set status = 'cancelled', responded_at = now()
  where room_id = p_room_id
    and status = 'pending'
    and (proposer_id = v_uid or target_user_id = v_uid);

  delete from public.rockey_calendar_members
  where room_id = p_room_id and user_id = v_uid;

  return true;
end;
$function$;

-- Create a proposal; the target must currently belong to the same shared calendar.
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
security invoker
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_category text := coalesce(p_category, 'general');
  v_frequency text := coalesce(p_recurrence_frequency, 'none');
  v_all_day boolean := coalesce(p_all_day, false);
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.' using errcode = '28000';
  end if;
  if not public.rockey_calendar_is_member(p_room_id) then
    raise exception '이 캘린더의 참여자만 일정을 제안할 수 있습니다.' using errcode = '42501';
  end if;
  if p_target_user_id is null or p_target_user_id = v_uid then
    raise exception '일정을 제안할 참여자를 선택해 주세요.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.rockey_calendar_members m
    where m.room_id = p_room_id and m.user_id = p_target_user_id
  ) then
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
    raise exception '올바른 일정 종류를 선택해 주세요.' using errcode = '22023';
  end if;
  if v_category in ('deadline','birthday','memo') then
    v_all_day := true;
  end if;
  if v_category in ('deadline','memo') then
    v_frequency := 'none';
  elsif v_category = 'birthday' and v_frequency = 'none' then
    v_frequency := 'yearly';
  end if;
  if v_frequency not in ('none','daily','weekly','monthly','yearly','interval_days') then
    raise exception '반복 방식을 확인해 주세요.' using errcode = '22023';
  end if;
  if p_recurrence_until is not null
     and p_recurrence_until < (p_starts_at at time zone 'Asia/Seoul')::date then
    raise exception '반복 종료일은 첫 일정 날짜보다 빠를 수 없습니다.' using errcode = '22023';
  end if;

  insert into public.rockey_calendar_event_proposals(
    room_id, proposer_id, target_user_id, title, notes, starts_at, ends_at,
    all_day, category, recurrence_frequency, recurrence_interval,
    recurrence_weekdays, recurrence_month_day, recurrence_month, recurrence_until
  )
  values (
    p_room_id, v_uid, p_target_user_id, btrim(p_title), coalesce(p_notes, ''),
    p_starts_at, p_ends_at, v_all_day, v_category, v_frequency,
    greatest(1, least(365, coalesce(p_recurrence_interval, 1))),
    coalesce(p_recurrence_weekdays, '{}'::smallint[]),
    p_recurrence_month_day, p_recurrence_month, p_recurrence_until
  )
  returning id into v_id;

  return v_id;
end;
$function$;

-- Only the requested schedule owner can approve or decline. Approval and event creation are atomic.
create or replace function public.rockey_calendar_respond_event_proposal(
  p_proposal_id uuid,
  p_accept boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_proposal public.rockey_calendar_event_proposals%rowtype;
  v_event_id uuid;
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.' using errcode = '28000';
  end if;

  select * into v_proposal
  from public.rockey_calendar_event_proposals p
  where p.id = p_proposal_id
  for update;

  if not found then
    raise exception '일정 제안 내용을 찾을 수 없습니다.' using errcode = 'P0002';
  end if;
  if v_proposal.target_user_id <> v_uid then
    raise exception '이 일정 제안의 대상자만 승인하거나 거절할 수 있습니다.' using errcode = '42501';
  end if;
  if v_proposal.status <> 'pending' then
    raise exception '이미 처리된 일정 제안입니다.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.rockey_calendar_members m
    where m.room_id = v_proposal.room_id and m.user_id = v_uid
  ) then
    raise exception '이 캘린더의 참여자만 일정 제안을 처리할 수 있습니다.' using errcode = '42501';
  end if;

  if coalesce(p_accept, false) then
    insert into public.rockey_calendar_events(
      room_id, creator_id, proposed_by, title, notes, starts_at, ends_at,
      all_day, category, recurrence_frequency, recurrence_interval,
      recurrence_weekdays, recurrence_month_day, recurrence_month, recurrence_until
    )
    values (
      v_proposal.room_id, v_uid, v_proposal.proposer_id, v_proposal.title,
      v_proposal.notes, v_proposal.starts_at, v_proposal.ends_at,
      v_proposal.all_day, v_proposal.category, v_proposal.recurrence_frequency,
      v_proposal.recurrence_interval, v_proposal.recurrence_weekdays,
      v_proposal.recurrence_month_day, v_proposal.recurrence_month,
      v_proposal.recurrence_until
    )
    returning id into v_event_id;

    update public.rockey_calendar_event_proposals
    set status = 'accepted', accepted_event_id = v_event_id, responded_at = now()
    where id = p_proposal_id;
    return v_event_id;
  end if;

  update public.rockey_calendar_event_proposals
  set status = 'declined', responded_at = now()
  where id = p_proposal_id;

  return null;
end;
$function$;

-- Notify only the people directly involved in a proposed schedule.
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
  elsif old.status = 'pending' and new.status in ('accepted','declined') then
    select coalesce(nullif(u.name, ''), '캘린더 참여자') into v_actor_name
    from public.users u where u.user_id = new.target_user_id::text;

    v_target := new.proposer_id;
    v_title := case when new.status = 'accepted'
      then '일정 제안이 승인됐어요' else '일정 제안이 거절됐어요' end;
    v_body := coalesce(v_actor_name, '캘린더 참여자') || '님이 "' ||
      coalesce(v_room_name, '공유 캘린더') || '"의 일정 제안을 ' ||
      case when new.status = 'accepted' then '승인했어요: ' else '거절했어요: ' end ||
      new.title;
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

drop trigger if exists rockey_calendar_event_proposal_notify_insert
  on public.rockey_calendar_event_proposals;
create trigger rockey_calendar_event_proposal_notify_insert
  after insert on public.rockey_calendar_event_proposals
  for each row execute function public.rockey_calendar_notify_event_proposal();

drop trigger if exists rockey_calendar_event_proposal_notify_response
  on public.rockey_calendar_event_proposals;
create trigger rockey_calendar_event_proposal_notify_response
  after update of status on public.rockey_calendar_event_proposals
  for each row execute function public.rockey_calendar_notify_event_proposal();

revoke all on function public.rockey_calendar_leave_room(uuid) from public, anon;
revoke all on function public.rockey_calendar_propose_event(
  uuid,uuid,text,text,timestamptz,timestamptz,boolean,text,text,integer,smallint[],smallint,smallint,date
) from public, anon;
revoke all on function public.rockey_calendar_respond_event_proposal(uuid,boolean) from public, anon;
revoke all on function public.rockey_calendar_notify_event_proposal() from public, anon, authenticated;

grant execute on function public.rockey_calendar_leave_room(uuid) to authenticated;
grant execute on function public.rockey_calendar_propose_event(
  uuid,uuid,text,text,timestamptz,timestamptz,boolean,text,text,integer,smallint[],smallint,smallint,date
) to authenticated;
grant execute on function public.rockey_calendar_respond_event_proposal(uuid,boolean) to authenticated;

do $publication$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'rockey_calendar_event_proposals'
  ) then
    alter publication supabase_realtime
      add table public.rockey_calendar_event_proposals;
  end if;
end;
$publication$;
