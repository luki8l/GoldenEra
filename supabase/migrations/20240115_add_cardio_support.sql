-- Add 'type' to exercises
ALTER TABLE exercises ADD COLUMN type text DEFAULT 'strength' CHECK (type IN ('strength', 'cardio'));

-- Add 'distance' (km) and 'duration' (seconds) to workout_sets
ALTER TABLE workout_sets ADD COLUMN distance numeric;
ALTER TABLE workout_sets ADD COLUMN duration numeric;
