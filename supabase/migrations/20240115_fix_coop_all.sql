-- 1. Add the missing 'partners' column to workouts if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'workouts' AND column_name = 'partners') THEN
        ALTER TABLE workouts ADD COLUMN partners text[];
    END IF;
END $$;

-- 2. Open up Profiles so users can see each other's names
-- (Drop existing restrictive policies first to avoid conflicts)
DROP POLICY IF EXISTS "Users can see own profile" ON profiles;
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON profiles;

CREATE POLICY "Profiles are viewable by everyone" ON profiles
  FOR SELECT USING (auth.role() = 'authenticated');

-- 3. Open up Workout Sets so partners can see active sets
DROP POLICY IF EXISTS "Users can see own sets" ON workout_sets;
DROP POLICY IF EXISTS "Workout sets are viewable by everyone" ON workout_sets;

CREATE POLICY "Workout sets are viewable by everyone" ON workout_sets
  FOR SELECT USING (auth.role() = 'authenticated');

-- 4. Open up Workout Exercises so mapping works
DROP POLICY IF EXISTS "Users can see own exercises" ON exercises; 
-- (Keep 'exercises' private if they are personal custom ones? 
--  Actually, for co-op mapping to work easily, seeing the host's exercise definition helps. 
--  Let's allow reading all exercises for now.)
CREATE POLICY "Exercises are viewable by everyone" ON exercises
  FOR SELECT USING (auth.role() = 'authenticated');

-- 5. Open up Workout Exercises (the link table)
DROP POLICY IF EXISTS "Users can see own workout exercises" ON workout_exercises;
CREATE POLICY "Workout exercises are viewable by everyone" ON workout_exercises
  FOR SELECT USING (auth.role() = 'authenticated');
