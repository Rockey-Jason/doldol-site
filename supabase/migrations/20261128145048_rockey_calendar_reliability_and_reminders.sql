-- Reliable calendar occurrence exceptions, range loading, and in-site reminders.

create extension if not exists pg_cron with schema pg_catalog;

alter table public.rockey_calendar_events
  add column if not exists reminder_minutes_before integer not null default 0;

alter table public.rockey_calendar_events
  drop constraint if exists rockey_calendar_events_reminder_minutes_check;
alter table public.rockey_calendar_events
  add constraint rockey_calendar_events_reminder_minutes_check
  check (reminder_minutes_before in (0, 5, 10, 15, 30, 60, 1440));

create index if not exists rockey_calendar_events_reminder_scan_idx
  on public.rockey_calendar_events (starts_at)
  where reminder_minutes_before > 0;

create table if not exists public.rockey_calendar_event_occurrence_overrides (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rockey_calendar_rooms(id) on delete cascade,
  event_id uuid not null references public.rockey_calendar_events(id) on delete cascade,
  occurrence_date date not null,
  is_cancelled boolean not null default false,
  title text,
  notes text,
  starts_at timestamptz,
  ends_at timestamptz,
  all_day boolean,
  category text,
  created_by uuid not null references auth.users(id) on delete cascade,
  updated_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rockey_calendar_event_occurrence_override_unique unique(event_id, occurrence_date),
  constraint rockey_calendar_event_occurrence_override_title_check
    check (title is null or char_length(btrim(title)) between 1 and 120),
  constraint rockey_calendar_event_occurrence_override_notes_check
    check (notes is null or char_length(notes) <= 4000),
  constraint rockey_calendar_event_occurrence_override_category_check
    check (category is null or category in ('general','meeting','study','game','event','deadline','birthday','memo')),
  constraint rockey_calendar_event_occurrence_override_range_check
    check ((starts_at is null and ends_at is null) or (starts_at is not null and ends_at is not null and ends_at > starts_at))
);

create index if not exists rockey_calendar_occurrence_overrides_room_date_idx
  on public.rockey_calendar_event_occurrence_overrides(room_id, occurrence_date);
create index if not exists rockey_calendar_occurrence_overrides_event_idx
  on public.rockey_calendar_event_occurrence_overrides(event_id, occurrence_date);

alter table public.rockey_calendar_event_occurrence_overrides enable row level security;
grant select, insert, update, delete
  on public.rockey_calendar_event_occurrence_overrides to authenticated;

drop policy if exists rockey_calendar_occurrence_overrides_member_read
  on public.rockey_calendar_event_occurrence_overrides;
create policy rockey_calendar_occurrence_overrides_member_read
  on public.rockey_calendar_event_occurrence_overrides
  for select to authenticated
  using (public.rockey_calendar_is_member(room_id));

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

create or replace function public.rockey_calendar_events_for_range(
  p_room_id uuid,
  p_from date,
  p_to_exclusive date
)
returns setof public.rockey_calendar_events
language sql
stable
security invoker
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
        and (e.recurrence_until is null or e.recurrence_until >= p_from)
      )
    )
  order by e.starts_at asc;
$function$;

revoke all on function public.rockey_calendar_events_for_range(uuid,date,date) from public, anon;
grant execute on function public.rockey_calendar_events_for_range(uuid,date,date) to authenticated;

create or replace function public.rockey_calendar_touch_occurrence_override()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$function$;

drop trigger if exists rockey_calendar_occurrence_override_touch
  on public.rockey_calendar_event_occurrence_overrides;
create trigger rockey_calendar_occurrence_override_touch
  before update on public.rockey_calendar_event_occurrence_overrides
  for each row execute function public.rockey_calendar_touch_occurrence_override();

create or replace function public.rockey_calendar_process_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := clock_timestamp();
  v_local_today date := (clock_timestamp() at time zone 'Asia/Seoul')::date;
  v_event record;
  v_day date;
  v_base_date date;
  v_day_diff integer;
  v_week_diff integer;
  v_month_diff integer;
  v_year_diff integer;
  v_day_of_week integer;
  v_target_day integer;
  v_target_month integer;
  v_days_in_month integer;
  v_occurrence_start timestamptz;
  v_occurrence_end timestamptz;
  v_due_at timestamptz;
  v_title text;
  v_override public.rockey_calendar_event_occurrence_overrides%rowtype;
  v_count integer := 0;
begin
  for v_event in
    select e.*
    from public.rockey_calendar_events e
    where e.reminder_minutes_before > 0
      and e.starts_at <= v_now + interval '3 days'
      and (e.recurrence_until is null or e.recurrence_until >= v_local_today - 2)
  loop
    v_base_date := (v_event.starts_at at time zone 'Asia/Seoul')::date;

    for v_day in
      select series_day::date
      from generate_series(
        greatest(v_base_date, v_local_today - 2)::timestamp,
        (v_local_today + 3)::timestamp,
        interval '1 day'
      ) as series_day
    loop
      if v_day < v_base_date then continue; end if;
      if v_event.recurrence_until is not null and v_day > v_event.recurrence_until then continue; end if;

      v_day_diff := v_day - v_base_date;
      v_day_of_week := extract(dow from v_day)::integer;

      if v_event.recurrence_frequency = 'none' then
        if v_day <> v_base_date then continue; end if;
      elsif v_event.recurrence_frequency in ('daily','interval_days') then
        if mod(v_day_diff, greatest(v_event.recurrence_interval,1)) <> 0 then continue; end if;
      elsif v_event.recurrence_frequency = 'weekly' then
        v_week_diff := ((v_day - v_day_of_week) -
          (v_base_date - extract(dow from v_base_date)::integer)) / 7;
        if v_week_diff < 0 or mod(v_week_diff,greatest(v_event.recurrence_interval,1)) <> 0 then continue; end if;
        if cardinality(v_event.recurrence_weekdays) > 0 then
          if not (v_day_of_week::smallint = any(v_event.recurrence_weekdays)) then continue; end if;
        elsif v_day_of_week <> extract(dow from v_base_date)::integer then
          continue;
        end if;
      elsif v_event.recurrence_frequency = 'monthly' then
        v_month_diff := (extract(year from v_day)::integer * 12 + extract(month from v_day)::integer) -
          (extract(year from v_base_date)::integer * 12 + extract(month from v_base_date)::integer);
        v_days_in_month := extract(day from (date_trunc('month',v_day::timestamp) + interval '1 month - 1 day'))::integer;
        v_target_day := least(coalesce(v_event.recurrence_month_day,extract(day from v_base_date)::integer),v_days_in_month);
        if v_month_diff < 0 or mod(v_month_diff,greatest(v_event.recurrence_interval,1)) <> 0
          or extract(day from v_day)::integer <> v_target_day then continue; end if;
      elsif v_event.recurrence_frequency = 'yearly' then
        v_year_diff := extract(year from v_day)::integer - extract(year from v_base_date)::integer;
        v_target_month := coalesce(v_event.recurrence_month,extract(month from v_base_date)::integer);
        v_days_in_month := extract(day from (
          date_trunc('month',make_date(extract(year from v_day)::integer,v_target_month,1)::timestamp)
          + interval '1 month - 1 day'
        ))::integer;
        v_target_day := least(coalesce(v_event.recurrence_month_day,extract(day from v_base_date)::integer),v_days_in_month);
        if v_year_diff < 0 or mod(v_year_diff,greatest(v_event.recurrence_interval,1)) <> 0
          or extract(month from v_day)::integer <> v_target_month
          or extract(day from v_day)::integer <> v_target_day then continue; end if;
      else
        continue;
      end if;

      select * into v_override
      from public.rockey_calendar_event_occurrence_overrides o
      where o.event_id = v_event.id and o.occurrence_date = v_day;
      if found and v_override.is_cancelled then continue; end if;

      v_occurrence_start := coalesce(
        v_override.starts_at,
        ((v_day::timestamp + (v_event.starts_at at time zone 'Asia/Seoul')::time) at time zone 'Asia/Seoul')
      );
      v_occurrence_end := coalesce(v_override.ends_at,v_occurrence_start + (v_event.ends_at - v_event.starts_at));
      v_due_at := v_occurrence_start - make_interval(mins => v_event.reminder_minutes_before);
      if v_due_at < v_now - interval '2 minutes' or v_due_at > v_now then continue; end if;

      v_title := coalesce(v_override.title,v_event.title);
      insert into public.dori_notifications(user_id,category,title,body,target_url,metadata,dedupe_key)
      select
        m.user_id,'system','일정 시작 예정',
        '"' || v_title || '" 일정이 ' ||
          case
            when v_event.reminder_minutes_before = 1440 then '하루'
            when v_event.reminder_minutes_before = 60 then '1시간'
            else v_event.reminder_minutes_before::text || '분'
          end || ' 후 시작돼요.',
        './rockey-calendar.html?room=' || v_event.room_id::text ||
          '&date=' || (v_occurrence_start at time zone 'Asia/Seoul')::date::text,
        jsonb_build_object('kind','calendar_event_reminder','event_id',v_event.id,
          'occurrence_date',v_day,'room_id',v_event.room_id,
          'reminder_minutes_before',v_event.reminder_minutes_before),
        'calendar-event-reminder:' || v_event.id::text || ':' || v_day::text || ':' || m.user_id::text
      from public.rockey_calendar_members m
      where m.room_id = v_event.room_id
      on conflict (user_id,dedupe_key) do nothing;
      get diagnostics v_day_diff = row_count;
      v_count := v_count + v_day_diff;
    end loop;
  end loop;
  return v_count;
end;
$function$;

revoke all on function public.rockey_calendar_process_reminders() from public, anon, authenticated;

do $schedule$
declare v_job_id bigint;
begin
  select jobid into v_job_id from cron.job where jobname='rockey-calendar-reminders' limit 1;
  if v_job_id is null then
    perform cron.schedule('rockey-calendar-reminders','* * * * *',
      'select public.rockey_calendar_process_reminders();');
  else
    perform cron.alter_job(job_id:=v_job_id,schedule:='* * * * *',
      command:='select public.rockey_calendar_process_reminders();',active:=true);
  end if;
end;
$schedule$;

do $realtime$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public'
      and tablename='rockey_calendar_event_occurrence_overrides'
  ) then
    alter publication supabase_realtime add table public.rockey_calendar_event_occurrence_overrides;
  end if;
end;
$realtime$;
