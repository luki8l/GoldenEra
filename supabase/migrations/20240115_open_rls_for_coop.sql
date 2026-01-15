-- RELAX RLS FOR CO-OP
-- Run this to allow users to see and edit each other's workouts (if they have the ID)

begin;

-- 1. GYMS (Guest needs to see Host's Gym details)
drop policy if exists "Users can see own gyms" on gyms;
create policy "Authenticated can see all gyms" on gyms for select to authenticated using (true);

-- 2. WORKOUTS (Guest needs to load Host's Active Workout)
drop policy if exists "Users can see own workouts" on workouts;
create policy "Authenticated can see all workouts" on workouts for select to authenticated using (true);

-- 3. WORKOUT SETS (Guest needs to see Host's Sets AND Insert their own into Host's workout)
drop policy if exists "Users can see own sets" on workout_sets;
create policy "Authenticated can see all sets" on workout_sets for select to authenticated using (true);

drop policy if exists "Users can insert own sets" on workout_sets;
-- We keep 'insert' open so Guest can add set to Host's workout_id. 
-- The user_id is forced to auth.uid() by the application logic anyway? 
-- Actually we should enforce auth.uid() = user_id in the check, but allow any workout_id.
create policy "Authenticated can insert sets" on workout_sets for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own sets" on workout_sets;
-- Guest needs to update their own sets? Yes.
-- Guest might need to update Host's sets? (Spotter/Editor mode)?
-- Let's stick to "Update Own Sets" for now to prevent griefing, OR allow all if we trust friends.
-- "Update Own Sets" is safer if we ensure ownership.
create policy "Users can update own sets" on workout_sets for update using (auth.uid() = user_id);

commit;
