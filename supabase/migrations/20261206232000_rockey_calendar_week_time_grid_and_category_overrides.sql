-- Matches the live migration rockey_calendar_week_time_grid_and_category_overrides.
BEGIN;

ALTER TABLE public.rockey_calendar_events
  DROP CONSTRAINT IF EXISTS rockey_calendar_events_category_check;
ALTER TABLE public.rockey_calendar_events
  ADD CONSTRAINT rockey_calendar_events_category_check CHECK (
    category = ANY (ARRAY[
      'general','meeting','study','game','event','deadline','birthday','memo',
      'appointment','exercise','meal','travel','work','school','family','shopping',
      'holiday','important','other','class','exam','presentation','project','club',
      'outing','volunteer','chores','hobby','sports','errand'
    ]::text[])
    OR (
      category LIKE 'custom:%'
      AND char_length(category) BETWEEN 8 AND 32
      AND btrim(substr(category, 8)) <> ''
      AND substr(category, 8) = btrim(substr(category, 8))
    )
  );

ALTER TABLE public.rockey_calendar_event_occurrence_overrides
  DROP CONSTRAINT IF EXISTS rockey_calendar_event_occurrence_override_category_check;
ALTER TABLE public.rockey_calendar_event_occurrence_overrides
  ADD CONSTRAINT rockey_calendar_event_occurrence_override_category_check CHECK (
    category IS NULL
    OR category = ANY (ARRAY[
      'general','meeting','study','game','event','deadline','birthday','memo',
      'appointment','exercise','meal','travel','work','school','family','shopping',
      'holiday','important','other','class','exam','presentation','project','club',
      'outing','volunteer','chores','hobby','sports','errand'
    ]::text[])
    OR (
      category LIKE 'custom:%'
      AND char_length(category) BETWEEN 8 AND 32
      AND btrim(substr(category, 8)) <> ''
      AND substr(category, 8) = btrim(substr(category, 8))
    )
  );

COMMIT;
