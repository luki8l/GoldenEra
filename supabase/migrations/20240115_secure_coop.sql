-- SECURE CO-OP RLS
-- We revert "Public Read" to "Owner Only" where possible, using Lobby logic for exceptions.

begin;

-- 1. GYMS: Strict Privacy.
-- Guest uses LOCAL gym now, so no need to read Host's gym.
drop policy if exists "Authenticated can see all gyms" on gyms;
create policy "Users can see own gyms" on gyms for select using (auth.uid() = user_id);

-- 2. WORKOUTS: Owner + Lobby Members.
drop policy if exists "Authenticated can see all workouts" on workouts;

create policy "Users can see own workouts" on workouts for select
using (
  auth.uid() = user_id -- Owner
  OR
  id in (
    -- Allow reading if it is the ACTIVE workout of a lobby I am a MEMBER of
    select active_workout_id from lobbies l
    join lobby_members lm on l.id = lm.lobby_id
    where lm.user_id = auth.uid()
  )
);

-- 3. WORKOUT_SETS: Similar to Workouts
drop policy if exists "Authenticated can see all sets" on workout_sets;

create policy "See own or lobby sets" on workout_sets for select
using (
  auth.uid() = user_id -- Own
  OR
  workout_id in (
     select active_workout_id from lobbies l
     join lobby_members lm on l.id = lm.lobby_id
     where lm.user_id = auth.uid()
  )
);

-- 4. EXERCISES:
-- We keep "Authenticated can see all exercises" for now because complex RLS here causes "Guest sees blank card" bugs.
-- We rely on the Client Filter (.eq('user_id', user.id)) in the UI to hide others' exercises from the list.
-- This is a tradeoff for MVP stability.

commit;
