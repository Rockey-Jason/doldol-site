-- Allow verified administrators to update only the moderation workflow fields on community reports.
-- RLS policy dori_community_reports_admin_update remains the authorization boundary.
grant update (status, reviewed_by, reviewed_at)
on public.dori_community_reports to authenticated;