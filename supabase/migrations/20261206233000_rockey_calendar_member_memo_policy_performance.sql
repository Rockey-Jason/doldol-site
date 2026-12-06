-- Matches the live migration rockey_calendar_member_memo_policy_performance.
BEGIN;

CREATE INDEX IF NOT EXISTS rockey_calendar_events_deleted_by_idx
  ON public.rockey_calendar_events (deleted_by)
  WHERE deleted_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS rockey_calendar_management_requests_owner_id_idx
  ON public.rockey_calendar_management_requests (owner_id);
CREATE INDEX IF NOT EXISTS rockey_calendar_management_requests_requester_id_idx
  ON public.rockey_calendar_management_requests (requester_id);
CREATE INDEX IF NOT EXISTS rockey_calendar_monthly_memos_updated_by_idx
  ON public.rockey_calendar_monthly_memos (updated_by);

DROP POLICY IF EXISTS rockey_calendar_monthly_memos_member_insert
  ON public.rockey_calendar_monthly_memos;
CREATE POLICY rockey_calendar_monthly_memos_member_insert
  ON public.rockey_calendar_monthly_memos
  FOR INSERT TO authenticated
  WITH CHECK (
    public.rockey_calendar_is_member(room_id)
    AND updated_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS rockey_calendar_monthly_memos_member_update
  ON public.rockey_calendar_monthly_memos;
CREATE POLICY rockey_calendar_monthly_memos_member_update
  ON public.rockey_calendar_monthly_memos
  FOR UPDATE TO authenticated
  USING (public.rockey_calendar_is_member(room_id))
  WITH CHECK (
    public.rockey_calendar_is_member(room_id)
    AND updated_by = (SELECT auth.uid())
  );

COMMIT;
