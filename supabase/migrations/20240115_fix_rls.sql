-- FIX RLS POLICIES
-- Run this in Supabase SQL Editor to enable full access for authenticated users

-- 1. GYMS
create policy "Users can update own gyms" on gyms for update using (auth.uid() = user_id);
create policy "Users can delete own gyms" on gyms for delete using (auth.uid() = user_id);

-- 2. EXERCISES (This was the one causing the error)
create policy "Users can see own exercises" on exercises for select using (auth.uid() = user_id);
create policy "Users can insert own exercises" on exercises for insert with check (auth.uid() = user_id);
create policy "Users can update own exercises" on exercises for update using (auth.uid() = user_id);
create policy "Users can delete own exercises" on exercises for delete using (auth.uid() = user_id);

-- 3. WORKOUTS
create policy "Users can see own workouts" on workouts for select using (auth.uid() = user_id);
create policy "Users can insert own workouts" on workouts for insert with check (auth.uid() = user_id);
create policy "Users can update own workouts" on workouts for update using (auth.uid() = user_id);
create policy "Users can delete own workouts" on workouts for delete using (auth.uid() = user_id);

-- 4. WORKOUT_SETS
create policy "Users can see own sets" on workout_sets for select using (auth.uid() = user_id);
create policy "Users can insert own sets" on workout_sets for insert with check (auth.uid() = user_id);
create policy "Users can update own sets" on workout_sets for update using (auth.uid() = user_id);
create policy "Users can delete own sets" on workout_sets for delete using (auth.uid() = user_id);

-- 5. PROFILES
-- Profiles might need to be visible to others for Co-op, but for now restrict to own
create policy "Users can see own profile" on profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);
create policy "Users can insert own profile" on profiles for insert with check (auth.uid() = id);
