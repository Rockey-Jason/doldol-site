create or replace function public.rockey_calendar_cleanup_management_on_member_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  update public.rockey_calendar_management_requests
  set status = case when status = 'approved' then 'revoked' else 'cancelled' end,
      responded_at = now()
  where room_id = old.room_id
    and (requester_id = old.user_id or owner_id = old.user_id)
    and status in ('pending','approved');
  return old;
end;
$function$;

revoke all on function public.rockey_calendar_cleanup_management_on_member_leave() from public, anon, authenticated;