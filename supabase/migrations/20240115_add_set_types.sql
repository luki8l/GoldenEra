-- Add set_type column to workout_sets
ALTER TABLE public.workout_sets
ADD COLUMN IF NOT EXISTS set_type text DEFAULT 'normal';

-- Add check constraint to ensure valid values
ALTER TABLE public.workout_sets
ADD CONSTRAINT check_set_type 
CHECK (set_type IN ('normal', 'warmup', 'dropset', 'failure'));
