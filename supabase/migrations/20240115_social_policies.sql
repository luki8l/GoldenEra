-- Enable public read access for profiles (so users can see partner names)
DROP POLICY IF EXISTS "Users can see own profile" ON profiles;
CREATE POLICY "Profiles are viewable by everyone" ON profiles
  FOR SELECT USING (auth.role() = 'authenticated');

-- Enable read access for workout_sets (so users can see partner sets in co-op)
DROP POLICY IF EXISTS "Users can see own sets" ON workout_sets;
CREATE POLICY "Workout sets are viewable by everyone" ON workout_sets
  FOR SELECT USING (auth.role() = 'authenticated');

-- Enable read access for workouts (optional, but helpful for syncing status)
DROP POLICY IF EXISTS "Users can see own workouts" ON workouts;
CREATE POLICY "Workouts are viewable by everyone" ON workouts
  FOR SELECT USING (auth.role() = 'authenticated');

-- Enable read access for workout_exercises (so users can map exercises)
CREATE POLICY "Workout exercises are viewable by everyone" ON workout_exercises
  FOR SELECT USING (auth.role() = 'authenticated');
