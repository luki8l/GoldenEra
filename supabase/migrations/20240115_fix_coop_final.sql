-- FINAL PERMISSIONS FIX
BEGIN;

-- 1. Profiles: allow everyone read access
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON profiles;
CREATE POLICY "Profiles are viewable by everyone" ON profiles
  FOR SELECT USING (auth.role() = 'authenticated');

-- 2. Workout Sets: allow everyone read access
DROP POLICY IF EXISTS "Workout sets are viewable by everyone" ON workout_sets;
CREATE POLICY "Workout sets are viewable by everyone" ON workout_sets
  FOR SELECT USING (auth.role() = 'authenticated');

-- 3. Workouts: allow everyone read access
DROP POLICY IF EXISTS "Workouts are viewable by everyone" ON workouts;
CREATE POLICY "Workouts are viewable by everyone" ON workouts
  FOR SELECT USING (auth.role() = 'authenticated');

-- 4. Exercises: allow everyone read access
DROP POLICY IF EXISTS "Exercises are viewable by everyone" ON exercises;
CREATE POLICY "Exercises are viewable by everyone" ON exercises
  FOR SELECT USING (auth.role() = 'authenticated');

-- 5. Workout Exercises: allow everyone read access
DROP POLICY IF EXISTS "Workout exercises are viewable by everyone" ON workout_exercises;
CREATE POLICY "Workout exercises are viewable by everyone" ON workout_exercises
  FOR SELECT USING (auth.role() = 'authenticated');

COMMIT;
