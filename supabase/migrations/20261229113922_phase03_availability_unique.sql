CREATE UNIQUE INDEX IF NOT EXISTS availability_rules_one_window_per_day
  ON public.availability_rules (charger_id, day_of_week);