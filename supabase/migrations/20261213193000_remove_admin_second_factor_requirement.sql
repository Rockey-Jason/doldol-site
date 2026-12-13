CREATE OR REPLACE FUNCTION public.admin_is_authorized()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.users AS u
      WHERE u.user_id = auth.uid()::text
        AND u.is_admin IS TRUE
        AND coalesce(u.user_level, 0) >= 10
    );
$function$;
