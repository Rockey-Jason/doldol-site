create table if not exists public.rockey_calendar_management_requests (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rockey_calendar_rooms(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','approved','declined','cancelled','revoked','relinquished')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint rockey_calendar_management_no_self check (requester_id <> owner_id)
);

create unique index if not exists rockey_calendar_management_one_active_pair
  on public.rockey_calendar_management_requests(room_id, requester_id, owner_id)
  where status in ('pending','approved');
create index if not exists rockey_calendar_management_owner_status_idx
  on public.rockey_calendar_management_requests(room_id, owner_id, status, created_at desc);
create index if not exists rockey_calendar_management_requester_status_idx
  on public.rockey_calendar_management_requests(room_id, requester_id, status, created_at desc);

alter table public.rockey_calendar_management_requests enable row level security;
revoke all on table public.rockey_calendar_management_requests from public, anon, authenticated;
grant select on table public.rockey_calendar_management_requests to authenticated;

drop policy if exists rockey_calendar_management_involved_read
  on public.rockey_calendar_management_requests;
create policy rockey_calendar_management_involved_read
  on public.rockey_calendar_management_requests
  for select to authenticated
  using (
    public.rockey_calendar_is_member(room_id)
    and (requester_id = (select auth.uid()) or owner_id = (select auth.uid()))
  );

create or replace function public.rockey_calendar_request_management(p_room_id uuid,p_owner_user_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_count integer;
begin
  if v_uid is null then raise exception '로그인이 필요합니다.' using errcode = '28000'; end if;
  if p_room_id is null or p_owner_user_id is null or p_owner_user_id = v_uid then
    raise exception '권한을 요청할 참여자를 확인해 주세요.' using errcode = '22023';
  end if;
  perform m.user_id from public.rockey_calendar_members m
  where m.room_id = p_room_id and m.user_id in (v_uid,p_owner_user_id)
  order by m.user_id for update;
  get diagnostics v_count = row_count;
  if v_count <> 2 then raise exception '같은 공유 캘린더에 참여 중인 사용자끼리만 요청할 수 있습니다.' using errcode = '42501'; end if;
  select r.id into v_id from public.rockey_calendar_management_requests r
  where r.room_id=p_room_id and r.requester_id=v_uid and r.owner_id=p_owner_user_id
    and r.status in ('pending','approved') limit 1;
  if v_id is not null then raise exception '이미 요청 중이거나 승인된 권한입니다.' using errcode = '23505'; end if;
  insert into public.rockey_calendar_management_requests(room_id,requester_id,owner_id)
  values(p_room_id,v_uid,p_owner_user_id) returning id into v_id;
  return v_id;
end;
$function$;

create or replace function public.rockey_calendar_respond_management_request(p_request_id uuid,p_approve boolean)
returns void language plpgsql security definer set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_request public.rockey_calendar_management_requests%rowtype;
begin
  if v_uid is null then raise exception '로그인이 필요합니다.' using errcode = '28000'; end if;
  select r.* into v_request from public.rockey_calendar_management_requests r where r.id=p_request_id for update;
  if not found then raise exception '권한 요청을 찾을 수 없습니다.' using errcode = 'P0002'; end if;
  if v_request.owner_id <> v_uid then raise exception '일정 소유자만 이 요청에 응답할 수 있습니다.' using errcode = '42501'; end if;
  if v_request.status <> 'pending' then raise exception '이미 처리된 요청입니다.' using errcode = 'P0001'; end if;
  if not exists(select 1 from public.rockey_calendar_members m where m.room_id=v_request.room_id and m.user_id=v_request.owner_id)
     or not exists(select 1 from public.rockey_calendar_members m where m.room_id=v_request.room_id and m.user_id=v_request.requester_id) then
    raise exception '요청자 또는 일정 소유자가 캘린더 참여자가 아닙니다.' using errcode = '42501';
  end if;
  update public.rockey_calendar_management_requests
  set status=case when coalesce(p_approve,false) then 'approved' else 'declined' end,responded_at=now()
  where id=p_request_id;
end;
$function$;

create or replace function public.rockey_calendar_cancel_management_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '로그인이 필요합니다.' using errcode = '28000'; end if;
  update public.rockey_calendar_management_requests set status='cancelled',responded_at=now()
  where id=p_request_id and requester_id=v_uid and status='pending';
  if not found then raise exception '취소할 수 있는 대기 중 요청이 없습니다.' using errcode = '42501'; end if;
end;
$function$;

create or replace function public.rockey_calendar_revoke_management(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '로그인이 필요합니다.' using errcode = '28000'; end if;
  update public.rockey_calendar_management_requests set status='revoked',responded_at=now()
  where id=p_request_id and owner_id=v_uid and status='approved';
  if not found then raise exception '권한을 취소할 수 없습니다. 일정 소유자인지 확인해 주세요.' using errcode = '42501'; end if;
end;
$function$;

create or replace function public.rockey_calendar_relinquish_management(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '로그인이 필요합니다.' using errcode = '28000'; end if;
  update public.rockey_calendar_management_requests set status='relinquished',responded_at=now()
  where id=p_request_id and requester_id=v_uid and status='approved';
  if not found then raise exception '취소할 수 있는 승인된 의존하기 관계가 없습니다.' using errcode = '42501'; end if;
end;
$function$;

revoke all on function public.rockey_calendar_request_management(uuid,uuid) from public,anon;
revoke all on function public.rockey_calendar_respond_management_request(uuid,boolean) from public,anon;
revoke all on function public.rockey_calendar_cancel_management_request(uuid) from public,anon;
revoke all on function public.rockey_calendar_revoke_management(uuid) from public,anon;
revoke all on function public.rockey_calendar_relinquish_management(uuid) from public,anon;
grant execute on function public.rockey_calendar_request_management(uuid,uuid) to authenticated;
grant execute on function public.rockey_calendar_respond_management_request(uuid,boolean) to authenticated;
grant execute on function public.rockey_calendar_cancel_management_request(uuid) to authenticated;
grant execute on function public.rockey_calendar_revoke_management(uuid) to authenticated;
grant execute on function public.rockey_calendar_relinquish_management(uuid) to authenticated;

create or replace function public.rockey_calendar_cleanup_management_on_member_leave()
returns trigger language plpgsql set search_path = ''
as $function$
begin
  update public.rockey_calendar_management_requests
  set status=case when status='approved' then 'revoked' else 'cancelled' end,responded_at=now()
  where room_id=old.room_id and (requester_id=old.user_id or owner_id=old.user_id)
    and status in ('pending','approved');
  return old;
end;
$function$;

drop trigger if exists rockey_calendar_cleanup_management_on_member_leave on public.rockey_calendar_members;
create trigger rockey_calendar_cleanup_management_on_member_leave
after delete on public.rockey_calendar_members
for each row execute function public.rockey_calendar_cleanup_management_on_member_leave();

drop policy if exists rockey_calendar_events_author_or_owner_update on public.rockey_calendar_events;
create policy rockey_calendar_events_author_or_owner_update on public.rockey_calendar_events
for update to authenticated
using (
  public.rockey_calendar_is_member(room_id)
  and (creator_id=(select auth.uid()) or public.rockey_calendar_is_owner(room_id)
    or exists(select 1 from public.rockey_calendar_management_requests r
      where r.room_id=rockey_calendar_events.room_id and r.requester_id=(select auth.uid())
        and r.owner_id=rockey_calendar_events.creator_id and r.status='approved'))
)
with check (
  public.rockey_calendar_is_member(room_id)
  and (creator_id=(select auth.uid()) or public.rockey_calendar_is_owner(room_id)
    or exists(select 1 from public.rockey_calendar_management_requests r
      where r.room_id=rockey_calendar_events.room_id and r.requester_id=(select auth.uid())
        and r.owner_id=rockey_calendar_events.creator_id and r.status='approved'))
);

drop policy if exists rockey_calendar_events_author_or_owner_delete on public.rockey_calendar_events;
create policy rockey_calendar_events_author_or_owner_delete on public.rockey_calendar_events
for delete to authenticated
using (
  public.rockey_calendar_is_member(room_id)
  and (creator_id=(select auth.uid()) or public.rockey_calendar_is_owner(room_id)
    or exists(select 1 from public.rockey_calendar_management_requests r
      where r.room_id=rockey_calendar_events.room_id and r.requester_id=(select auth.uid())
        and r.owner_id=rockey_calendar_events.creator_id and r.status='approved'))
);

drop policy if exists rockey_calendar_occurrence_overrides_manager_insert on public.rockey_calendar_event_occurrence_overrides;
create policy rockey_calendar_occurrence_overrides_manager_insert on public.rockey_calendar_event_occurrence_overrides
for insert to authenticated
with check (
  created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and public.rockey_calendar_is_member(room_id)
  and exists(select 1 from public.rockey_calendar_events e
    where e.id=rockey_calendar_event_occurrence_overrides.event_id
      and e.room_id=rockey_calendar_event_occurrence_overrides.room_id
      and (e.creator_id=(select auth.uid()) or public.rockey_calendar_is_owner(e.room_id)
        or exists(select 1 from public.rockey_calendar_management_requests r
          where r.room_id=e.room_id and r.requester_id=(select auth.uid())
            and r.owner_id=e.creator_id and r.status='approved')))
);

drop policy if exists rockey_calendar_occurrence_overrides_manager_update on public.rockey_calendar_event_occurrence_overrides;
create policy rockey_calendar_occurrence_overrides_manager_update on public.rockey_calendar_event_occurrence_overrides
for update to authenticated
using (
  public.rockey_calendar_is_member(room_id)
  and exists(select 1 from public.rockey_calendar_events e
    where e.id=rockey_calendar_event_occurrence_overrides.event_id
      and e.room_id=rockey_calendar_event_occurrence_overrides.room_id
      and (e.creator_id=(select auth.uid()) or public.rockey_calendar_is_owner(e.room_id)
        or exists(select 1 from public.rockey_calendar_management_requests r
          where r.room_id=e.room_id and r.requester_id=(select auth.uid())
            and r.owner_id=e.creator_id and r.status='approved')))
)
with check (
  updated_by=(select auth.uid()) and public.rockey_calendar_is_member(room_id)
  and exists(select 1 from public.rockey_calendar_events e
    where e.id=rockey_calendar_event_occurrence_overrides.event_id
      and e.room_id=rockey_calendar_event_occurrence_overrides.room_id
      and (e.creator_id=(select auth.uid()) or public.rockey_calendar_is_owner(e.room_id)
        or exists(select 1 from public.rockey_calendar_management_requests r
          where r.room_id=e.room_id and r.requester_id=(select auth.uid())
            and r.owner_id=e.creator_id and r.status='approved')))
);

drop policy if exists rockey_calendar_occurrence_overrides_manager_delete on public.rockey_calendar_event_occurrence_overrides;
create policy rockey_calendar_occurrence_overrides_manager_delete on public.rockey_calendar_event_occurrence_overrides
for delete to authenticated
using (
  public.rockey_calendar_is_member(room_id)
  and exists(select 1 from public.rockey_calendar_events e
    where e.id=rockey_calendar_event_occurrence_overrides.event_id
      and e.room_id=rockey_calendar_event_occurrence_overrides.room_id
      and (e.creator_id=(select auth.uid()) or public.rockey_calendar_is_owner(e.room_id)
        or exists(select 1 from public.rockey_calendar_management_requests r
          where r.room_id=e.room_id and r.requester_id=(select auth.uid())
            and r.owner_id=e.creator_id and r.status='approved')))
);

create or replace function public.rockey_calendar_add_event_for_member(
 p_room_id uuid,p_target_user_id uuid,p_title text,p_notes text,p_starts_at timestamptz,p_ends_at timestamptz,
 p_all_day boolean,p_category text,p_recurrence_frequency text,p_recurrence_interval integer,
 p_recurrence_weekdays smallint[],p_recurrence_month_day smallint,p_recurrence_month smallint,p_recurrence_until date
) returns uuid language plpgsql security definer set search_path = ''
as $function$
declare
 v_uid uuid:=auth.uid();v_id uuid;v_permission_id uuid;v_locked_member_count integer;
 v_category text:=coalesce(p_category,'general');v_frequency text:=coalesce(p_recurrence_frequency,'none');
 v_month_day smallint:=p_recurrence_month_day;v_month smallint:=p_recurrence_month;v_until date:=p_recurrence_until;
 v_weekdays smallint[]:=coalesce(p_recurrence_weekdays,'{}'::smallint[]);
begin
 if v_uid is null then raise exception '로그인이 필요합니다.' using errcode='28000'; end if;
 if p_target_user_id is null or p_target_user_id=v_uid then raise exception '내가 아닌 다른 참여자를 선택해 주세요.' using errcode='22023'; end if;
 select r.id into v_permission_id from public.rockey_calendar_management_requests r
 where r.room_id=p_room_id and r.requester_id=v_uid and r.owner_id=p_target_user_id and r.status='approved'
 for share;
 if not found then raise exception '상대방이 일정 관리 권한을 승인하지 않았어요.' using errcode='42501'; end if;
 perform m.user_id from public.rockey_calendar_members m
 where m.room_id=p_room_id and m.user_id in (v_uid,p_target_user_id)
 order by m.user_id for update;
 get diagnostics v_locked_member_count=row_count;
 if v_locked_member_count<>2 then raise exception '요청자와 일정 소유자가 모두 이 캘린더 참여자여야 합니다.' using errcode='42501'; end if;
 if char_length(btrim(coalesce(p_title,''))) not between 1 and 120 then raise exception '일정 제목은 1~120자로 입력해 주세요.' using errcode='22023'; end if;
 if char_length(coalesce(p_notes,''))>4000 then raise exception '메모는 4000자 이내로 입력해 주세요.' using errcode='22023'; end if;
 if p_starts_at is null or p_ends_at is null or p_ends_at<=p_starts_at then raise exception '시작과 종료 날짜 및 시간을 확인해 주세요.' using errcode='22023'; end if;
 if v_category not in ('general','meeting','study','game','event','deadline','birthday','memo') then raise exception '올바른 계획 종류를 선택해 주세요.' using errcode='22023'; end if;
 if v_frequency not in ('none','daily','weekly','monthly','yearly','interval_days') then raise exception '일정 방식을 확인해 주세요.' using errcode='22023'; end if;
 if coalesce(p_recurrence_interval,1) not between 1 and 365 then raise exception '반복 간격은 1~365 사이여야 합니다.' using errcode='22023'; end if;
 if not (v_weekdays <@ array[0,1,2,3,4,5,6]::smallint[]) then raise exception '반복 요일을 확인해 주세요.' using errcode='22023'; end if;
 if p_recurrence_month_day is not null and p_recurrence_month_day not between 1 and 31 then raise exception '반복 날짜를 확인해 주세요.' using errcode='22023'; end if;
 if p_recurrence_month is not null and p_recurrence_month not between 1 and 12 then raise exception '반복 월을 확인해 주세요.' using errcode='22023'; end if;
 if v_frequency='none' then
  v_month_day:=null;v_month:=null;v_until:=null;v_weekdays:='{}'::smallint[];
 else
  if v_until is not null and v_until<(p_starts_at at time zone 'Asia/Seoul')::date then raise exception '반복 종료일은 첫 일정 날짜보다 빠를 수 없습니다.' using errcode='22023'; end if;
  if v_frequency<>'weekly' then v_weekdays:='{}'::smallint[]; end if;
  if v_frequency not in ('monthly','yearly') then v_month_day:=null; end if;
  if v_frequency<>'yearly' then v_month:=null; end if;
 end if;
 insert into public.rockey_calendar_events(
  room_id,creator_id,proposed_by,title,notes,starts_at,ends_at,all_day,category,
  recurrence_frequency,recurrence_interval,recurrence_weekdays,recurrence_month_day,recurrence_month,recurrence_until
 ) values (
  p_room_id,p_target_user_id,v_uid,btrim(p_title),coalesce(p_notes,''),p_starts_at,p_ends_at,coalesce(p_all_day,false),
  v_category,v_frequency,greatest(1,least(365,coalesce(p_recurrence_interval,1))),
  v_weekdays,v_month_day,v_month,v_until
 ) returning id into v_id;
 return v_id;
end;
$function$;

revoke all on function public.rockey_calendar_add_event_for_member(uuid,uuid,text,text,timestamptz,timestamptz,boolean,text,text,integer,smallint[],smallint,smallint,date) from public,anon;
grant execute on function public.rockey_calendar_add_event_for_member(uuid,uuid,text,text,timestamptz,timestamptz,boolean,text,text,integer,smallint[],smallint,smallint,date) to authenticated;

alter table public.rockey_calendar_rooms drop column if exists allow_member_event_additions;

do $publication$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime')
    and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='rockey_calendar_management_requests') then
  alter publication supabase_realtime add table public.rockey_calendar_management_requests;
 end if;
end;
$publication$;
