-- CHANGE REPS TO NUMERIC
-- Run this in Supabase SQL Editor
alter table workout_sets
  alter column reps type numeric;
