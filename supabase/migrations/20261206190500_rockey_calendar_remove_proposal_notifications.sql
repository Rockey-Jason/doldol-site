DELETE FROM public.dori_notifications WHERE metadata->>'kind' = 'calendar_event_proposal';
